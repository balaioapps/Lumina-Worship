'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const RTMP_URL_RE = /^rtmps?:\/\/[A-Za-z0-9.-]+(:\d{1,5})?(\/[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=-]*)?$/;
const MAX_RECONNECT_ATTEMPTS = 6;
const RECONNECT_DELAY_MS = 3000;

function resolveFfmpegPath() {
  // 1. Check ffmpeg-static (works both in dev and packaged app.asar.unpacked)
  try {
    const rawStatic = require('ffmpeg-static');
    if (typeof rawStatic === 'string' && rawStatic.length > 0) {
      const unpacked = rawStatic.includes('app.asar')
        ? rawStatic.replace('app.asar', 'app.asar.unpacked')
        : rawStatic;
      if (fs.existsSync(unpacked)) return unpacked;
      if (fs.existsSync(rawStatic)) return rawStatic;
    }
  } catch {
    // ffmpeg-static optional if unavailable on platform
  }

  // 2. Check packaged resources/ffmpeg directory
  const binaryName = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
  const candidates = [
    process.resourcesPath ? path.join(process.resourcesPath, 'ffmpeg', binaryName) : null,
    path.join(__dirname, 'assets', 'ffmpeg', binaryName),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }

  // 3. Fallback to system PATH
  const pathDirs = String(process.env.PATH || '').split(path.delimiter);
  for (const dir of pathDirs) {
    if (!dir) continue;
    const candidate = path.join(dir, binaryName);
    if (fs.existsSync(candidate)) return candidate;
  }

  return null;
}

function validateAndBuildTargetUrl(rtmpUrl, streamKey) {
  const cleanUrl = String(rtmpUrl || '').trim();
  const cleanKey = String(streamKey || '').trim();

  if (!cleanUrl || cleanUrl.startsWith('-') || !RTMP_URL_RE.test(cleanUrl)) {
    throw new Error('URL do servidor RTMPS inválida. Use rtmps://live-upload.instagram.com:443/rtmp/');
  }
  if (/[\s\r\n\0]/.test(cleanUrl)) {
    throw new Error('URL RTMPS contém caracteres inválidos.');
  }
  if (!cleanKey) {
    throw new Error('Informe a Chave de Transmissão do Instagram Live Producer.');
  }
  if (cleanKey.startsWith('-') || /[\s\r\n\0]/.test(cleanKey)) {
    throw new Error('Chave de Transmissão contém espaços ou caracteres inválidos.');
  }

  const normalizedBase = cleanUrl.endsWith('/') ? cleanUrl : `${cleanUrl}/`;
  return `${normalizedBase}${cleanKey}`;
}

function createInstagramLiveController({ onStatusChange }) {
  let ffmpegPath = resolveFfmpegPath();
  let proc = null;
  let wantLive = false;
  let activeTargetUrl = '';
  let activeMimeType = 'video/webm';
  let reconnectTimer = null;
  let elapsedTimer = null;
  let watchdogTimer = null;
  let livePromoteTimer = null;
  let killedManually = false;
  let spawnCounter = 0;
  let lastProgressAt = 0;

  const state = {
    state: 'idle', // 'idle' | 'starting' | 'live' | 'reconnecting' | 'error'
    startedAt: null,
    elapsedSeconds: 0,
    error: null,
    ffmpegAvailable: Boolean(ffmpegPath),
    ffmpegPath,
    bytesSent: 0,
    bitrateKbps: 0,
    fps: 0,
    reconnectAttempt: 0,
    spawnSeq: 0,
  };

  const emitStatus = (patch = {}) => {
    Object.assign(state, patch);
    if (state.startedAt && (state.state === 'live' || state.state === 'reconnecting')) {
      state.elapsedSeconds = Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000));
    }
    try {
      onStatusChange({ ...state });
    } catch {
      // ignore listener errors
    }
  };

  const clearTimers = () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (elapsedTimer) {
      clearInterval(elapsedTimer);
      elapsedTimer = null;
    }
    if (watchdogTimer) {
      clearInterval(watchdogTimer);
      watchdogTimer = null;
    }
    if (livePromoteTimer) {
      clearTimeout(livePromoteTimer);
      livePromoteTimer = null;
    }
  };

  const startElapsedTicker = () => {
    if (elapsedTimer) clearInterval(elapsedTimer);
    elapsedTimer = setInterval(() => {
      if (state.startedAt && (state.state === 'live' || state.state === 'reconnecting')) {
        emitStatus({
          elapsedSeconds: Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000)),
        });
      }
    }, 1000);
    if (typeof elapsedTimer.unref === 'function') elapsedTimer.unref();
  };

  const startWatchdog = (child) => {
    if (watchdogTimer) clearInterval(watchdogTimer);
    lastProgressAt = Date.now();
    watchdogTimer = setInterval(() => {
      if (proc !== child || !wantLive) return;
      const queued = child.stdin && !child.stdin.destroyed ? child.stdin.writableLength : 0;
      const stalledMs = Date.now() - lastProgressAt;
      // If FFmpeg stops making progress for 12s while chunks pile up, force clean reconnect
      if (state.state === 'live' && queued > 2 * 1024 * 1024 && stalledMs > 12000) {
        try {
          child.kill('SIGKILL');
        } catch {
          // ignore
        }
      }
    }, 3000);
    if (typeof watchdogTimer.unref === 'function') watchdogTimer.unref();
  };

  const spawnFfmpeg = (isReconnect = false) => {
    ffmpegPath = resolveFfmpegPath();
    if (!ffmpegPath) {
      wantLive = false;
      emitStatus({
        state: 'error',
        ffmpegAvailable: false,
        ffmpegPath: null,
        error: 'Codificador FFmpeg não encontrado neste computador.',
      });
      return false;
    }

    spawnCounter += 1;
    const currentSpawnSeq = spawnCounter;
    const inputFormat = activeMimeType.includes('matroska') ? 'matroska' : 'webm';
    const args = [
      '-hide_banner',
      '-loglevel',
      'warning',
      '-stats',
      '-stats_period',
      '1',
      '-probesize',
      '512k',
      '-analyzeduration',
      '500000',
      '-fflags',
      '+nobuffer+discardcorrupt',
      '-thread_queue_size',
      '1024',
      '-f',
      inputFormat,
      '-i',
      'pipe:0',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-tune',
      'zerolatency',
      '-profile:v',
      'main',
      '-level',
      '3.1',
      '-s',
      '720x1280',
      '-pix_fmt',
      'yuv420p',
      '-fps_mode',
      'cfr',
      '-r',
      '30',
      '-g',
      '60',
      '-keyint_min',
      '60',
      '-sc_threshold',
      '0',
      '-b:v',
      '2200k',
      '-maxrate',
      '2600k',
      '-bufsize',
      '4400k',
      '-af',
      'aresample=async=1:first_pts=0',
      '-c:a',
      'aac',
      '-ar',
      '44100',
      '-ac',
      '2',
      '-b:a',
      '128k',
      '-flvflags',
      'no_duration_filesize',
      '-flush_packets',
      '1',
      '-tcp_nodelay',
      '1',
      '-f',
      'flv',
      activeTargetUrl,
    ];

    killedManually = false;
    emitStatus({
      state: isReconnect ? 'reconnecting' : 'starting',
      ffmpegAvailable: true,
      ffmpegPath,
      spawnSeq: currentSpawnSeq,
      error: null,
    });

    const child = spawn(ffmpegPath, args, {
      shell: false,
      stdio: ['pipe', 'ignore', 'pipe'],
      windowsHide: true,
    });
    proc = child;
    startWatchdog(child);

    let stderrTail = '';
    child.stderr.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      stderrTail = `${stderrTail}${text}`.slice(-1000);

      const fpsMatch = /fps=\s*([\d.]+)/.exec(text);
      const bitrateMatch = /bitrate=\s*([\d.]+)kbits\/s/.exec(text);
      const patch = {};
      if (fpsMatch) {
        const parsedFps = Math.round(Number(fpsMatch[1]) || 0);
        if (parsedFps >= 0) patch.fps = parsedFps;
      }
      if (bitrateMatch) {
        const parsedKbps = Math.round(Number(bitrateMatch[1]) || 0);
        if (parsedKbps >= 0) patch.bitrateKbps = parsedKbps;
      }
      if (fpsMatch || bitrateMatch) {
        lastProgressAt = Date.now();
      }
      if (Object.keys(patch).length > 0) {
        if (state.state === 'starting' || state.state === 'reconnecting') {
          patch.state = 'live';
          patch.reconnectAttempt = 0;
          if (!state.startedAt) patch.startedAt = Date.now();
          startElapsedTicker();
        }
        emitStatus(patch);
      }
    });

    child.stdin.on('error', () => {
      // Ignore EPIPE when ffmpeg terminates
    });

    child.on('error', (err) => {
      if (proc !== child) return;
      proc = null;
      wantLive = false;
      clearTimers();
      emitStatus({
        state: 'error',
        error: `Erro ao iniciar FFmpeg: ${err && err.message ? err.message : 'desconhecido'}`,
      });
    });

    child.on('exit', (code) => {
      if (proc !== child) return;
      proc = null;
      if (watchdogTimer) {
        clearInterval(watchdogTimer);
        watchdogTimer = null;
      }
      if (killedManually || !wantLive) {
        clearTimers();
        emitStatus({
          state: 'idle',
          startedAt: null,
          elapsedSeconds: 0,
          bitrateKbps: 0,
          fps: 0,
          bytesSent: 0,
          reconnectAttempt: 0,
        });
        return;
      }

      const nextAttempt = state.reconnectAttempt + 1;
      if (nextAttempt <= MAX_RECONNECT_ATTEMPTS) {
        emitStatus({
          state: 'reconnecting',
          reconnectAttempt: nextAttempt,
          error: `Conexão oscilou (tentativa ${nextAttempt}/${MAX_RECONNECT_ATTEMPTS})...`,
        });
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          if (wantLive) spawnFfmpeg(true);
        }, RECONNECT_DELAY_MS);
        return;
      }

      wantLive = false;
      clearTimers();
      const friendlyErr =
        stderrTail.includes('403') || stderrTail.includes('Unauthorized')
          ? 'Chave de transmissão recusada pelo Instagram. Gere uma nova chave no Live Producer.'
          : stderrTail.includes('I/O error') || stderrTail.includes('Connection refused')
            ? 'Não foi possível conectar ao servidor RTMPS do Instagram. Verifique a internet e a chave.'
            : `Transmissão encerrada inesperadamente (código ${code ?? 'N/A'}).`;
      emitStatus({
        state: 'error',
        startedAt: null,
        elapsedSeconds: 0,
        bitrateKbps: 0,
        fps: 0,
        error: friendlyErr,
      });
    });

    // Promote to live after 2.2s if ffmpeg stays up cleanly without errors
    if (livePromoteTimer) clearTimeout(livePromoteTimer);
    livePromoteTimer = setTimeout(() => {
      livePromoteTimer = null;
      if (proc === child && wantLive && (state.state === 'starting' || state.state === 'reconnecting')) {
        if (!state.startedAt) state.startedAt = Date.now();
        startElapsedTicker();
        emitStatus({
          state: 'live',
          reconnectAttempt: 0,
          error: null,
        });
      }
    }, 2200);

    return true;
  };

  const stop = () => {
    wantLive = false;
    killedManually = true;
    clearTimers();
    const current = proc;
    proc = null;
    if (current) {
      try {
        if (current.stdin && !current.stdin.destroyed) {
          current.stdin.end();
        }
      } catch {
        // ignore
      }
      try {
        current.kill('SIGTERM');
      } catch {
        // ignore
      }
      const forceKill = setTimeout(() => {
        try {
          if (!current.killed) current.kill('SIGKILL');
        } catch {
          // ignore
        }
      }, 2000);
      if (typeof forceKill.unref === 'function') forceKill.unref();
    }
    emitStatus({
      state: 'idle',
      startedAt: null,
      elapsedSeconds: 0,
      bitrateKbps: 0,
      fps: 0,
      bytesSent: 0,
      reconnectAttempt: 0,
      error: null,
    });
    return { ...state };
  };

  const start = ({ rtmpUrl, streamKey, mimeType }) => {
    try {
      activeTargetUrl = validateAndBuildTargetUrl(rtmpUrl, streamKey);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Configuração RTMPS inválida.';
      emitStatus({ state: 'error', error: message });
      return { ok: false, error: message, status: { ...state } };
    }

    stop();
    activeMimeType = String(mimeType || 'video/webm');
    wantLive = true;
    const ok = spawnFfmpeg(false);
    return { ok, status: { ...state }, error: state.error };
  };

  const writeChunk = (buffer, chunkSpawnSeq) => {
    if (!proc || !proc.stdin || proc.stdin.destroyed || !buffer) return false;
    if (
      typeof chunkSpawnSeq === 'number' &&
      chunkSpawnSeq > 0 &&
      chunkSpawnSeq !== state.spawnSeq
    ) {
      // Drop stale chunks from a prior MediaRecorder generation cleanly
      return false;
    }
    try {
      const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
      if (buf.length === 0) return false;
      state.bytesSent += buf.length;
      if (proc.stdin.writableLength > 20 * 1024 * 1024) {
        // Severely deadlocked pipe: kill stalled FFmpeg to force a clean reconnect instead of corrupting EBML
        const stalled = proc;
        try {
          stalled.kill('SIGKILL');
        } catch {
          // ignore
        }
        return false;
      }
      proc.stdin.write(buf);
      return true;
    } catch {
      return false;
    }
  };

  const getStatus = () => {
    ffmpegPath = resolveFfmpegPath();
    state.ffmpegAvailable = Boolean(ffmpegPath);
    state.ffmpegPath = ffmpegPath;
    if (state.startedAt && (state.state === 'live' || state.state === 'reconnecting')) {
      state.elapsedSeconds = Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000));
    }
    return { ...state };
  };

  return { start, writeChunk, stop, getStatus };
}

module.exports = { createInstagramLiveController };
