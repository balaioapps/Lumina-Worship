import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildSongLyricIndex,
  matchTranscriptToSlide,
  type SongLyricIndex,
} from '../lib/autoListenMatcher';
import {
  clearAutoListenModels,
  DEFAULT_AUTO_LISTEN_PREFS,
  downloadAutoListenModel,
  getCachedModelSizeBytes,
  isAutoListenModelCached,
  loadAutoListenPreferences,
  loadCachedAutoListenAssets,
  saveAutoListenPreferences,
} from '../lib/autoListenModelStore';
import type {
  AutoListenModelProfile,
  AutoListenPreferences,
  AutoListenState,
  LiveOutputState,
  Song,
} from '../types/worship';

export interface AudioInputOption {
  deviceId: string;
  label: string;
}

interface UseAutoListenOptions {
  liveState: LiveOutputState;
  songs: Song[];
  onAutoJumpSlide: (song: Song, slideIndex: number) => void;
}

const TARGET_SAMPLE_RATE = 16000;
const RING_SECONDS = 3.6;
const RING_SAMPLES = Math.round(TARGET_SAMPLE_RATE * RING_SECONDS);
const TRANSCRIBE_INTERVAL_MS = 1150;

function downsampleTo16k(input: Float32Array, sourceRate: number): Float32Array {
  if (sourceRate === TARGET_SAMPLE_RATE) return input;
  const ratio = sourceRate / TARGET_SAMPLE_RATE;
  const newLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(newLen);
  for (let i = 0; i < newLen; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
      count += 1;
    }
    out[i] = count > 0 ? sum / count : input[Math.min(start, input.length - 1)];
  }
  return out;
}

function createInitialState(prefs: AutoListenPreferences): AutoListenState {
  return {
    enabled: false,
    status: 'idle',
    modelProfile: prefs.modelProfile,
    modelReady: false,
    audioLevel: 0,
    lastHeardText: '',
    lastMatchConfidence: 0,
    lastMatchSlideIndex: null,
    lastJumpAt: null,
    manualHoldUntil: null,
    deviceId: prefs.preferredDeviceId,
    deviceLabel: '',
    downloadProgress: 0,
    downloadLabel: undefined,
    errorMessage: null,
  };
}

export function useAutoListen({ liveState, songs, onAutoJumpSlide }: UseAutoListenOptions) {
  const [prefs, setPrefs] = useState<AutoListenPreferences>(() => loadAutoListenPreferences());
  const [state, setState] = useState<AutoListenState>(() => createInitialState(prefs));
  const [devices, setDevices] = useState<AudioInputOption[]>([]);
  const [cachedSizeMb, setCachedSizeMb] = useState<number>(0);

  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const liveStateRef = useRef(liveState);
  liveStateRef.current = liveState;
  const songsRef = useRef(songs);
  songsRef.current = songs;
  const onAutoJumpSlideRef = useRef(onAutoJumpSlide);
  onAutoJumpSlideRef.current = onAutoJumpSlide;

  const stateRef = useRef(state);
  stateRef.current = state;

  const workerRef = useRef<Worker | null>(null);
  const workerProfileRef = useRef<AutoListenModelProfile | null>(null);
  const workerReadyRef = useRef(false);
  const workerBusyRef = useRef(false);
  const requestIdRef = useRef(0);
  const downloadAbortRef = useRef<AbortController | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const ringBufferRef = useRef<Float32Array>(new Float32Array(RING_SAMPLES));
  const ringWritePosRef = useRef(0);
  const ringFilledRef = useRef(0);
  const latestRmsRef = useRef(0);
  const lastHeardAtRef = useRef(0);
  const lastLevelEmitRef = useRef(0);
  const tickTimerRef = useRef<number | null>(null);
  const manualHoldTimerRef = useRef<number | null>(null);
  const songIndexCacheRef = useRef<SongLyricIndex | null>(null);

  const activeSong = useMemo(() => {
    if (liveState.content.kind !== 'song') return null;
    const songId = liveState.content.songId;
    return songs.find((s) => s.id === songId) ?? null;
  }, [liveState.content, songs]);

  useEffect(() => {
    if (!activeSong) {
      songIndexCacheRef.current = null;
      return;
    }
    songIndexCacheRef.current = buildSongLyricIndex(activeSong.id, activeSong.slides);
  }, [activeSong]);

  const refreshModelCacheInfo = useCallback(async (profile: AutoListenModelProfile) => {
    const ready = await isAutoListenModelCached(profile);
    const bytes = ready ? await getCachedModelSizeBytes(profile) : 0;
    setCachedSizeMb(bytes > 0 ? Math.round(bytes / (1024 * 1024)) : 0);
    setState((prev) => ({
      ...prev,
      modelProfile: profile,
      modelReady: ready,
      status:
        !prev.enabled && (prev.status === 'model-missing' || prev.status === 'idle')
          ? ready
            ? 'idle'
            : 'model-missing'
          : prev.status,
    }));
    return ready;
  }, []);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      setDevices([]);
      return;
    }
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const inputs: AudioInputOption[] = list
        .filter((d) => d.kind === 'audioinput')
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label?.trim() || `Entrada de áudio ${idx + 1}`,
        }));
      setDevices(inputs);
    } catch {
      // ignore permission-restricted enumerate errors
    }
  }, []);

  useEffect(() => {
    void refreshModelCacheInfo(prefs.modelProfile);
    void refreshDevices();
    const md = navigator.mediaDevices;
    if (!md?.addEventListener) return;
    const onChange = () => void refreshDevices();
    md.addEventListener('devicechange', onChange);
    return () => md.removeEventListener('devicechange', onChange);
  }, [prefs.modelProfile, refreshDevices, refreshModelCacheInfo]);

  const stopAudioPipeline = useCallback(() => {
    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceNodeRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.onended = null;
        track.stop();
      }
      streamRef.current = null;
    }
    ringWritePosRef.current = 0;
    ringFilledRef.current = 0;
    latestRmsRef.current = 0;
  }, []);

  const disposeWorker = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    workerReadyRef.current = false;
    workerBusyRef.current = false;
    workerProfileRef.current = null;
  }, []);

  const handleWorkerResult = useCallback((text: string) => {
    const trimmed = text.trim();
    const current = liveStateRef.current;
    const now = Date.now();
    const curState = stateRef.current;

    if (!curState.enabled) return;

    if (trimmed) {
      setState((prev) => ({
        ...prev,
        lastHeardText: trimmed,
      }));
    }

    if (curState.manualHoldUntil && now < curState.manualHoldUntil) {
      return;
    }

    const content = current.content;
    if (content.kind !== 'song') {
      return;
    }

    const song = songsRef.current.find((s) => s.id === content.songId);
    if (!song || song.slides.length < 2) return;

    let index = songIndexCacheRef.current;
    if (!index || index.songId !== song.id) {
      index = buildSongLyricIndex(song.id, song.slides);
      songIndexCacheRef.current = index;
    }

    const match = matchTranscriptToSlide(
      trimmed,
      index,
      content.slideIndex,
      prefsRef.current.confidenceThreshold
    );

    if (!match) return;

    setState((prev) => ({
      ...prev,
      lastMatchConfidence: match.confidence,
      lastMatchSlideIndex: match.slideIndex,
    }));

    if (match.slideIndex === content.slideIndex) return;

    const cooldownMs = prefsRef.current.cooldownSeconds * 1000;
    if (curState.lastJumpAt && now - curState.lastJumpAt < cooldownMs) {
      return;
    }

    setState((prev) => ({
      ...prev,
      lastJumpAt: now,
      lastMatchConfidence: match.confidence,
      lastMatchSlideIndex: match.slideIndex,
    }));
    onAutoJumpSlideRef.current(song, match.slideIndex);
  }, []);

  const ensureWorkerReady = useCallback(
    async (profile: AutoListenModelProfile) => {
      if (workerRef.current && workerReadyRef.current && workerProfileRef.current === profile) {
        return true;
      }

      disposeWorker();
      setState((prev) => ({
        ...prev,
        status: 'loading',
        errorMessage: null,
      }));

      const assets = await loadCachedAutoListenAssets(profile);

      await new Promise<void>((resolve, reject) => {
        const worker = new Worker(new URL('../workers/autoListenWorker.ts', import.meta.url), {
          type: 'module',
        });
        workerRef.current = worker;
        workerProfileRef.current = profile;

        const onMessage = (ev: MessageEvent<{ type: string; text?: string; error?: string }>) => {
          const msg = ev.data;
          if (!msg) return;
          if (msg.type === 'ready') {
            workerReadyRef.current = true;
            workerBusyRef.current = false;
            resolve();
          } else if (msg.type === 'result') {
            workerBusyRef.current = false;
            if (typeof msg.text === 'string') {
              handleWorkerResult(msg.text);
            }
          } else if (msg.type === 'error') {
            workerBusyRef.current = false;
            if (!workerReadyRef.current) {
              reject(new Error(msg.error || 'Erro ao carregar modelo offline.'));
            } else {
              setState((prev) => ({
                ...prev,
                errorMessage: msg.error || 'Erro ao analisar áudio local.',
              }));
            }
          }
        };

        worker.addEventListener('message', onMessage);
        worker.addEventListener('error', (e) => {
          workerBusyRef.current = false;
          if (!workerReadyRef.current) {
            reject(new Error(e.message || 'Falha ao iniciar processo local de reconhecimento.'));
          }
        });

        worker.postMessage(
          {
            type: 'init',
            encoder: assets.encoder,
            decoder: assets.decoder,
            tokenizerJson: assets.tokenizerJson,
            wasmBinary: assets.wasmBinary,
            wasmMjsText: assets.wasmMjsText,
          },
          [assets.encoder, assets.decoder, assets.wasmBinary]
        );
      });

      return true;
    },
    [disposeWorker, handleWorkerResult]
  );

  const readLatestRingAudio = useCallback((): Float32Array => {
    const filled = ringFilledRef.current;
    const buf = ringBufferRef.current;
    const out = new Float32Array(filled);
    const start = (ringWritePosRef.current - filled + RING_SAMPLES) % RING_SAMPLES;
    if (start + filled <= RING_SAMPLES) {
      out.set(buf.subarray(start, start + filled), 0);
    } else {
      const firstLen = RING_SAMPLES - start;
      out.set(buf.subarray(start, RING_SAMPLES), 0);
      out.set(buf.subarray(0, filled - firstLen), firstLen);
    }
    return out;
  }, []);

  const stopListening = useCallback(() => {
    stopAudioPipeline();
    workerBusyRef.current = false;
    setState((prev) => ({
      ...prev,
      enabled: false,
      audioLevel: 0,
      status: prev.modelReady ? 'idle' : 'model-missing',
      errorMessage: null,
      manualHoldUntil: null,
    }));
  }, [stopAudioPipeline]);

  const startListening = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setState((prev) => ({
        ...prev,
        enabled: false,
        status: 'error',
        errorMessage: 'Este navegador não permite captura de microfone ou mesa de som.',
      }));
      return;
    }

    const profile = prefsRef.current.modelProfile;
    const ready = await isAutoListenModelCached(profile);
    if (!ready) {
      setState((prev) => ({
        ...prev,
        enabled: false,
        modelReady: false,
        status: 'model-missing',
        errorMessage: 'Baixe o modelo offline uma única vez para ativar a escuta sem internet.',
      }));
      return;
    }

    stopAudioPipeline();
    setState((prev) => ({
      ...prev,
      enabled: true,
      modelReady: true,
      status: 'loading',
      errorMessage: null,
    }));

    try {
      await ensureWorkerReady(profile);

      const preferredId = prefsRef.current.preferredDeviceId;
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            ...(preferredId ? { deviceId: { exact: preferredId } } : {}),
            echoCancellation: false,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      }

      if (!stateRef.current.enabled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      await refreshDevices();

      const track = stream.getAudioTracks()[0];
      const trackSettings = track?.getSettings();
      const activeDeviceId = trackSettings?.deviceId ?? preferredId ?? '';
      const activeDeviceLabel = track?.label || 'Entrada de áudio padrão';

      if (track) {
        track.onended = () => {
          stopAudioPipeline();
          setState((prev) => ({
            ...prev,
            enabled: false,
            audioLevel: 0,
            status: 'error',
            errorMessage: 'Entrada de áudio desconectada. Verifique o cabo USB ou microfone.',
          }));
        };
      }

      const audioCtx = new AudioContext();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      const source = audioCtx.createMediaStreamSource(stream);
      const processor = audioCtx.createScriptProcessor(4096, 1, 1);

      processor.onaudioprocess = (event) => {
        const input = event.inputBuffer.getChannelData(0);
        let sumSq = 0;
        for (let i = 0; i < input.length; i++) {
          sumSq += input[i] * input[i];
        }
        const rms = Math.sqrt(sumSq / Math.max(1, input.length));
        latestRmsRef.current = rms;

        const resampled = downsampleTo16k(input, audioCtx.sampleRate);
        const ring = ringBufferRef.current;
        let wp = ringWritePosRef.current;
        for (let i = 0; i < resampled.length; i++) {
          ring[wp] = resampled[i];
          wp = (wp + 1) % RING_SAMPLES;
        }
        ringWritePosRef.current = wp;
        ringFilledRef.current = Math.min(RING_SAMPLES, ringFilledRef.current + resampled.length);

        if (rms >= prefsRef.current.sensitivity) {
          lastHeardAtRef.current = Date.now();
        }

        const now = performance.now();
        if (now - lastLevelEmitRef.current > 95) {
          lastLevelEmitRef.current = now;
          const level = Math.max(0, Math.min(1, rms * 5.2));
          setState((prev) => {
            if (!prev.enabled) return prev;
            if (Math.abs(prev.audioLevel - level) < 0.015) return prev;
            return { ...prev, audioLevel: Number(level.toFixed(3)) };
          });
        }
      };

      source.connect(processor);
      const muteGain = audioCtx.createGain();
      muteGain.gain.value = 0;
      processor.connect(muteGain);
      muteGain.connect(audioCtx.destination);

      streamRef.current = stream;
      audioCtxRef.current = audioCtx;
      sourceNodeRef.current = source;
      processorRef.current = processor;

      const computeActiveStatus = () => {
        const curLive = liveStateRef.current;
        if (curLive.content.kind !== 'song') return 'waiting-song';
        const hold = stateRef.current.manualHoldUntil;
        if (hold && Date.now() < hold) return 'paused-manual';
        return 'listening';
      };

      setState((prev) => ({
        ...prev,
        enabled: true,
        status: computeActiveStatus(),
        deviceId: activeDeviceId,
        deviceLabel: activeDeviceLabel,
        errorMessage: null,
      }));

      tickTimerRef.current = window.setInterval(() => {
        const curState = stateRef.current;
        if (!curState.enabled) return;

        const nextStatus = computeActiveStatus();
        if (curState.status !== nextStatus) {
          setState((prev) => ({ ...prev, status: nextStatus }));
        }

        if (nextStatus !== 'listening') return;
        if (!workerRef.current || !workerReadyRef.current || workerBusyRef.current) return;
        if (ringFilledRef.current < TARGET_SAMPLE_RATE * 1.4) return;

        const recentlyActive = Date.now() - lastHeardAtRef.current < 1600;
        if (!recentlyActive) return;

        const audioChunk = readLatestRingAudio();
        workerBusyRef.current = true;
        requestIdRef.current += 1;
        workerRef.current.postMessage(
          { type: 'transcribe', requestId: requestIdRef.current, audio: audioChunk },
          [audioChunk.buffer]
        );
      }, TRANSCRIBE_INTERVAL_MS);
    } catch (err) {
      stopAudioPipeline();
      let message = 'Não foi possível ativar a escuta de áudio.';
      if (err instanceof DOMException) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          message = 'Permissão de microfone negada. Libere o acesso no navegador ou sistema.';
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          message = 'Nenhum microfone ou mesa USB encontrado.';
        } else if (err.name === 'NotReadableError') {
          message = 'Esta entrada de áudio está sendo usada por outro programa.';
        }
      } else if (err instanceof Error && err.message) {
        message = err.message;
      }
      setState((prev) => ({
        ...prev,
        enabled: false,
        audioLevel: 0,
        status: 'error',
        errorMessage: message,
      }));
    }
  }, [ensureWorkerReady, readLatestRingAudio, refreshDevices, stopAudioPipeline]);

  useEffect(() => {
    if (!state.enabled) return;
    if (state.status === 'loading' || state.status === 'downloading') return;
    const isSong = liveState.content.kind === 'song';
    const isHold = Boolean(state.manualHoldUntil && Date.now() < state.manualHoldUntil);
    const desired = !isSong ? 'waiting-song' : isHold ? 'paused-manual' : 'listening';
    if (state.status !== desired) {
      setState((prev) => ({ ...prev, status: desired }));
    }
  }, [liveState.content.kind, state.enabled, state.manualHoldUntil, state.status]);

  const toggle = useCallback(
    async (forceEnabled?: boolean) => {
      const target = typeof forceEnabled === 'boolean' ? forceEnabled : !stateRef.current.enabled;
      if (target) {
        await startListening();
      } else {
        stopListening();
      }
    },
    [startListening, stopListening]
  );

  const notifyManualNavigation = useCallback(() => {
    if (!stateRef.current.enabled) return;
    const holdUntil = Date.now() + prefsRef.current.manualHoldSeconds * 1000;
    setState((prev) => ({
      ...prev,
      manualHoldUntil: holdUntil,
      status: liveStateRef.current.content.kind === 'song' ? 'paused-manual' : 'waiting-song',
    }));
    if (manualHoldTimerRef.current !== null) {
      window.clearTimeout(manualHoldTimerRef.current);
    }
    manualHoldTimerRef.current = window.setTimeout(() => {
      manualHoldTimerRef.current = null;
      setState((prev) => {
        if (!prev.enabled) return prev;
        return {
          ...prev,
          manualHoldUntil: null,
          status: liveStateRef.current.content.kind === 'song' ? 'listening' : 'waiting-song',
        };
      });
    }, prefsRef.current.manualHoldSeconds * 1000 + 80);
  }, []);

  const updatePreferences = useCallback(
    async (patch: Partial<AutoListenPreferences>) => {
      const next: AutoListenPreferences = { ...prefsRef.current, ...patch };
      setPrefs(next);
      saveAutoListenPreferences(next);

      if (patch.modelProfile && patch.modelProfile !== prefsRef.current.modelProfile) {
        const wasEnabled = stateRef.current.enabled;
        stopAudioPipeline();
        disposeWorker();
        const ready = await refreshModelCacheInfo(patch.modelProfile);
        if (wasEnabled && ready) {
          await startListening();
        } else if (wasEnabled && !ready) {
          setState((prev) => ({
            ...prev,
            enabled: false,
            status: 'model-missing',
          }));
        }
        return;
      }

      if (
        patch.preferredDeviceId !== undefined &&
        patch.preferredDeviceId !== prefsRef.current.preferredDeviceId &&
        stateRef.current.enabled
      ) {
        await startListening();
      }
    },
    [disposeWorker, refreshModelCacheInfo, startListening, stopAudioPipeline]
  );

  const downloadModel = useCallback(async (targetProfile?: AutoListenModelProfile) => {
    const profile = targetProfile ?? prefsRef.current.modelProfile;
    if (targetProfile && targetProfile !== prefsRef.current.modelProfile) {
      const nextPrefs = { ...prefsRef.current, modelProfile: targetProfile };
      setPrefs(nextPrefs);
      saveAutoListenPreferences(nextPrefs);
    }

    downloadAbortRef.current?.abort();
    const controller = new AbortController();
    downloadAbortRef.current = controller;

    setState((prev) => ({
      ...prev,
      modelProfile: profile,
      status: 'downloading',
      downloadProgress: 0,
      downloadLabel: 'Preparando download...',
      errorMessage: null,
    }));

    try {
      await downloadAutoListenModel(
        profile,
        (progress, label) => {
          setState((prev) => ({
            ...prev,
            status: 'downloading',
            downloadProgress: progress,
            downloadLabel: label,
          }));
        },
        controller.signal
      );
      const bytes = await getCachedModelSizeBytes(profile);
      setCachedSizeMb(bytes > 0 ? Math.round(bytes / (1024 * 1024)) : 0);
      setState((prev) => ({
        ...prev,
        modelReady: true,
        status: 'idle',
        downloadProgress: 1,
        downloadLabel: undefined,
        errorMessage: null,
      }));
    } catch (err) {
      const aborted = err instanceof DOMException && err.name === 'AbortError';
      setState((prev) => ({
        ...prev,
        status: prev.modelReady ? 'idle' : 'model-missing',
        downloadProgress: 0,
        downloadLabel: undefined,
        errorMessage: aborted
          ? null
          : err instanceof Error
            ? err.message
            : 'Não foi possível baixar o modelo offline.',
      }));
    } finally {
      if (downloadAbortRef.current === controller) {
        downloadAbortRef.current = null;
      }
    }
  }, []);

  const cancelDownload = useCallback(() => {
    downloadAbortRef.current?.abort();
  }, []);

  const removeCachedModels = useCallback(async () => {
    stopListening();
    disposeWorker();
    await clearAutoListenModels();
    setCachedSizeMb(0);
    setState((prev) => ({
      ...prev,
      modelReady: false,
      status: 'model-missing',
      downloadProgress: 0,
      downloadLabel: undefined,
      errorMessage: null,
    }));
  }, [disposeWorker, stopListening]);

  useEffect(() => {
    return () => {
      downloadAbortRef.current?.abort();
      if (manualHoldTimerRef.current !== null) {
        window.clearTimeout(manualHoldTimerRef.current);
      }
      stopAudioPipeline();
      disposeWorker();
    };
  }, [disposeWorker, stopAudioPipeline]);

  return {
    state,
    prefs: prefs ?? DEFAULT_AUTO_LISTEN_PREFS,
    devices,
    cachedSizeMb,
    toggle,
    startListening,
    stopListening,
    notifyManualNavigation,
    updatePreferences,
    refreshDevices,
    downloadModel,
    cancelDownload,
    removeCachedModels,
  };
}
