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
  let killedManually = false;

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

    const inputFormat = activeMimeType.includes('matroska') ? 'matroska' : 'webm';
    const args = [
      '-hide_banner',
      '-loglevel',
      'warning',
      '-fflags',
      '+genpts+nobuffer',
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
      'high',
      '-level',
      '4.1',
      '-s',
      '1080x1920',
      '-pix_fmt',
      'yuv420p',
      '-r',
      '30',
      '-g',
      '60',
      '-keyint_min',
      '60',
      '-sc_threshold',
      '0',
      '-b:v',
      '5000k',
      '-maxrate',
      '6000k',
      '-bufsize',
      '10000k',
      '-c:a',
      'aac',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-b:a',
      '192k',
      '-f',
      'flv',
      activeTargetUrl,
    ];

    killedManually = false;
    emitStatus({
      state: isReconnect ? 'reconnecting' : 'starting',
      ffmpegAvailable: true,
      ffmpegPath,
      error: null,
    });

    const child = spawn(ffmpegPath, args, {
      shell: false,
      stdio: ['pipe', 'ignore', 'pipe'],
      windowsHide: true,
    });
    proc = child;

    let stderrTail = '';
    child.stderr.on('data', (chunk) => {
      const text = chunk.toString('utf8');
      stderrTail = `${stderrTail}${text}`.slice(-1000);

      const fpsMatch = /fps=\s*([\d.]+)/.exec(text);
      const bitrateMatch = /bitrate=\s*([\d.]+)kbits\/s/.exec(text);
      const patch = {};
      if (fpsMatch) patch.fps = Math.round(Number(fpsMatch[1]) || 0);
      if (bitrateMatch) patch.bitrateKbps = Math.round(Number(bitrateMatch[1]) || 0);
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

    // Promote to live after 2.2s if ffmpeg stays up cleanly without errors (since loglevel=warning hides stats line)
    setTimeout(() => {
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

  const writeChunk = (buffer) => {
    if (!proc || !proc.stdin || proc.stdin.destroyed || !buffer) return false;
    try {
      const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
      if (buf.length === 0) return false;
      state.bytesSent += buf.length;
      if (proc.stdin.writableLength > 8 * 1024 * 1024) {
        // Drop old burst if network backpressures severely so memory stays flat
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
