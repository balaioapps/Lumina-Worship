import { useCallback, useEffect, useRef, useState } from 'react';
import { dmxUsbEngine } from '../lib/dmxUsbDriver';
import { deleteMediaBlob, loadMediaBlob, saveMediaBlob } from '../lib/mediaStorage';
import type { LiveOutputState, MediaFitMode } from '../types/worship';

const VIRADA_STORAGE_KEY = 'lumina_virada_show_v1';
const VIRADA_AUDIO_MEDIA_ID = 'virada_show_audio_v1';
const AUDIO_LEAD_MS = 15_000;
const LIGHTS_COUNTDOWN_LEAD_MS = 10_000;

export interface ViradaShowConfig {
  enabled: boolean;
  syncProjectorCountdown: boolean;
  useTargetTime: boolean;
  targetTime: string; // HH:MM
  audioFileName: string | null;
  audioVolume: number; // 0..1
  celebrationImageId: string | null;
  celebrationImageName: string | null;
  celebrationImageFit: MediaFitMode;
}

const DEFAULT_VIRADA_CONFIG: ViradaShowConfig = {
  enabled: true,
  syncProjectorCountdown: true,
  useTargetTime: false,
  targetTime: '00:00',
  audioFileName: null,
  audioVolume: 0.9,
  celebrationImageId: null,
  celebrationImageName: null,
  celebrationImageFit: 'contain',
};

function loadViradaConfig(): ViradaShowConfig {
  try {
    const raw = localStorage.getItem(VIRADA_STORAGE_KEY);
    if (!raw) return DEFAULT_VIRADA_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ViradaShowConfig>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_VIRADA_CONFIG.enabled,
      syncProjectorCountdown:
        typeof parsed.syncProjectorCountdown === 'boolean'
          ? parsed.syncProjectorCountdown
          : DEFAULT_VIRADA_CONFIG.syncProjectorCountdown,
      useTargetTime:
        typeof parsed.useTargetTime === 'boolean'
          ? parsed.useTargetTime
          : DEFAULT_VIRADA_CONFIG.useTargetTime,
      targetTime:
        typeof parsed.targetTime === 'string' && /^\d{2}:\d{2}$/.test(parsed.targetTime)
          ? parsed.targetTime
          : '00:00',
      audioFileName: typeof parsed.audioFileName === 'string' ? parsed.audioFileName : null,
      audioVolume:
        typeof parsed.audioVolume === 'number' && Number.isFinite(parsed.audioVolume)
          ? Math.max(0, Math.min(1, parsed.audioVolume))
          : 0.9,
      celebrationImageId:
        typeof parsed.celebrationImageId === 'string' && parsed.celebrationImageId.trim()
          ? parsed.celebrationImageId
          : null,
      celebrationImageName:
        typeof parsed.celebrationImageName === 'string' && parsed.celebrationImageName.trim()
          ? parsed.celebrationImageName
          : null,
      celebrationImageFit: parsed.celebrationImageFit === 'cover' ? 'cover' : 'contain',
    };
  } catch {
    return DEFAULT_VIRADA_CONFIG;
  }
}

function saveViradaConfig(cfg: ViradaShowConfig) {
  try {
    localStorage.setItem(VIRADA_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

function computeNextTargetEpochMs(hhmm: string, nowMs: number): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour > 23 || minute > 59) {
    return null;
  }
  const d = new Date(nowMs);
  d.setHours(hour, minute, 0, 0);
  if (d.getTime() <= nowMs) {
    d.setDate(d.getDate() + 1);
  }
  return d.getTime();
}

export type ViradaRuntimePhase = 'idle' | 'countdown' | 'celebration';

export interface ViradaShowControllerCallbacks {
  onShowCelebrationImage?: (image: {
    mediaId: string;
    name: string;
    fit: MediaFitMode;
  }) => void;
  onSyncTestCountdown?: (countdown: {
    active: boolean;
    running: boolean;
    durationSeconds?: number;
    remainingSeconds?: number;
    targetTimestamp: number | null;
  }) => void;
}

export interface ViradaShowController {
  config: ViradaShowConfig;
  phase: ViradaRuntimePhase;
  secondsRemaining: number | null;
  audioReady: boolean;
  audioPlaying: boolean;
  audioPreviewPlaying: boolean;
  audioError: string | null;
  imageReady: boolean;
  imagePreviewUrl: string | null;
  imageError: string | null;
  testRunning: boolean;
  updateConfig: (patch: Partial<ViradaShowConfig>) => void;
  selectAudioFile: (file: File) => Promise<void>;
  clearAudioFile: () => Promise<void>;
  selectCelebrationImageFile: (file: File) => Promise<void>;
  clearCelebrationImage: () => Promise<void>;
  togglePreviewAudio: () => void;
  unlockAudio: () => void;
  startTest15s: () => void;
  startCelebrationNow: () => void;
  stopShow: () => void;
}

export function useViradaShowController(
  liveState: LiveOutputState,
  dmxEnabled: boolean,
  dmxBlackout: boolean,
  callbacks?: ViradaShowControllerCallbacks
): ViradaShowController {
  const [config, setConfig] = useState<ViradaShowConfig>(() => loadViradaConfig());
  const [phase, setPhase] = useState<ViradaRuntimePhase>('idle');
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(null);
  const [audioReady, setAudioReady] = useState<boolean>(false);
  const [audioPlaying, setAudioPlaying] = useState<boolean>(false);
  const [audioPreviewPlaying, setAudioPreviewPlaying] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [imageReady, setImageReady] = useState<boolean>(false);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [manualOverride, setManualOverride] = useState<
    | { mode: 'none' }
    | { mode: 'countdown'; endEpochMs: number }
    | { mode: 'celebration'; startedAtEpochMs: number }
  >({ mode: 'none' });

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const imagePreviewUrlRef = useRef<string | null>(null);
  const configRef = useRef<ViradaShowConfig>(config);
  configRef.current = config;

  const callbacksRef = useRef<ViradaShowControllerCallbacks | undefined>(callbacks);
  callbacksRef.current = callbacks;

  const activePhaseRef = useRef<ViradaRuntimePhase>('idle');
  const triggeredAudioKeyRef = useRef<string | null>(null);
  const triggeredCelebrationKeyRef = useRef<string | null>(null);
  const triggeredImageKeyRef = useRef<string | null>(null);
  const testCountdownSyncedRef = useRef<boolean>(false);
  const clockTargetRef = useRef<{ hhmm: string; endEpochMs: number } | null>(null);

  useEffect(() => {
    saveViradaConfig(config);
    if (audioElRef.current) {
      audioElRef.current.volume = config.audioVolume;
    }
  }, [config]);

  const setAudioBlobUrl = useCallback((blob: Blob | null) => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setAudioPlaying(false);
    setAudioPreviewPlaying(false);
    if (!blob) {
      setAudioReady(false);
      return;
    }
    const url = URL.createObjectURL(blob);
    audioUrlRef.current = url;
    if (!audioElRef.current) {
      const el = new Audio();
      el.preload = 'auto';
      el.addEventListener('play', () => {
        setAudioPlaying(true);
      });
      el.addEventListener('pause', () => {
        setAudioPlaying(false);
      });
      el.addEventListener('ended', () => {
        setAudioPlaying(false);
        setAudioPreviewPlaying(false);
      });
      audioElRef.current = el;
    }
    audioElRef.current.src = url;
    audioElRef.current.volume = configRef.current.audioVolume;
    audioElRef.current.load();
    setAudioReady(true);
    setAudioError(null);
  }, []);

  const setImageBlobPreview = useCallback((blob: Blob | null) => {
    if (imagePreviewUrlRef.current) {
      URL.revokeObjectURL(imagePreviewUrlRef.current);
      imagePreviewUrlRef.current = null;
    }
    if (!blob) {
      setImagePreviewUrl(null);
      setImageReady(false);
      return;
    }
    const url = URL.createObjectURL(blob);
    imagePreviewUrlRef.current = url;
    setImagePreviewUrl(url);
    setImageReady(true);
    setImageError(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadMediaBlob(VIRADA_AUDIO_MEDIA_ID)
      .then((blob) => {
        if (cancelled) return;
        if (blob) {
          setAudioBlobUrl(blob);
        } else {
          setAudioReady(false);
        }
      })
      .catch(() => {
        if (!cancelled) setAudioReady(false);
      });
    return () => {
      cancelled = true;
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current = null;
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
    };
  }, [setAudioBlobUrl]);

  useEffect(() => {
    const imgId = config.celebrationImageId;
    if (!imgId) {
      setImageBlobPreview(null);
      return;
    }
    let cancelled = false;
    void loadMediaBlob(imgId)
      .then((blob) => {
        if (cancelled) return;
        if (blob) {
          setImageBlobPreview(blob);
        } else {
          setImageBlobPreview(null);
        }
      })
      .catch(() => {
        if (!cancelled) setImageBlobPreview(null);
      });
    return () => {
      cancelled = true;
    };
  }, [config.celebrationImageId, setImageBlobPreview]);

  useEffect(() => {
    return () => {
      if (imagePreviewUrlRef.current) {
        URL.revokeObjectURL(imagePreviewUrlRef.current);
        imagePreviewUrlRef.current = null;
      }
    };
  }, []);

  const unlockAudio = useCallback(() => {
    const el = audioElRef.current;
    if (!el || !audioUrlRef.current || !el.paused) return;
    try {
      const prevVol = el.volume;
      el.volume = 0;
      const p = el.play();
      if (p) {
        void p
          .then(() => {
            if (triggeredAudioKeyRef.current === null && activePhaseRef.current === 'idle') {
              el.pause();
              el.currentTime = 0;
            }
            el.volume = prevVol;
          })
          .catch(() => {
            el.volume = prevVol;
          });
      }
    } catch {
      // ignore unlock errors
    }
  }, []);

  const playViradaAudio = useCallback(() => {
    const el = audioElRef.current;
    if (!el || !audioUrlRef.current) return;
    setAudioPreviewPlaying(false);
    setAudioError(null);
    el.volume = configRef.current.audioVolume;
    el.currentTime = 0;
    void el
      .play()
      .then(() => {
        setAudioPlaying(true);
      })
      .catch(() => {
        setAudioPlaying(false);
        setAudioError(
          'O navegador bloqueou o som automático. Clique em Ouvir uma vez para liberar.'
        );
      });
  }, []);

  const stopViradaAudio = useCallback(() => {
    const el = audioElRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setAudioPlaying(false);
    setAudioPreviewPlaying(false);
  }, []);

  const triggerCelebrationImageIfSelected = useCallback((key: string) => {
    const cfg = configRef.current;
    if (!cfg.celebrationImageId) return;
    if (triggeredImageKeyRef.current === key) return;
    triggeredImageKeyRef.current = key;
    callbacksRef.current?.onShowCelebrationImage?.({
      mediaId: cfg.celebrationImageId,
      name: cfg.celebrationImageName || 'Imagem da Virada',
      fit: cfg.celebrationImageFit,
    });
  }, []);

  const updateConfig = useCallback((patch: Partial<ViradaShowConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      if (patch.targetTime !== undefined && patch.targetTime !== prev.targetTime) {
        clockTargetRef.current = null;
        triggeredCelebrationKeyRef.current = null;
        triggeredAudioKeyRef.current = null;
        triggeredImageKeyRef.current = null;
      }
      return next;
    });
  }, []);

  const selectAudioFile = useCallback(
    async (file: File) => {
      try {
        setAudioError(null);
        await saveMediaBlob(VIRADA_AUDIO_MEDIA_ID, file);
        setAudioBlobUrl(file);
        setConfig((prev) => ({ ...prev, audioFileName: file.name }));
      } catch {
        setAudioError('Não foi possível salvar o arquivo de áudio neste computador.');
      }
    },
    [setAudioBlobUrl]
  );

  const clearAudioFile = useCallback(async () => {
    stopViradaAudio();
    try {
      await deleteMediaBlob(VIRADA_AUDIO_MEDIA_ID);
    } catch {
      // ignore
    }
    setAudioBlobUrl(null);
    setConfig((prev) => ({ ...prev, audioFileName: null }));
    setAudioError(null);
  }, [setAudioBlobUrl, stopViradaAudio]);

  const selectCelebrationImageFile = useCallback(
    async (file: File) => {
      try {
        setImageError(null);
        const prevId = configRef.current.celebrationImageId;
        const nextId = `virada-img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        await saveMediaBlob(nextId, file);
        if (prevId && prevId !== nextId) {
          void deleteMediaBlob(prevId);
        }
        setImageBlobPreview(file);
        setConfig((prev) => ({
          ...prev,
          celebrationImageId: nextId,
          celebrationImageName: file.name.replace(/\.[^.]+$/, ''),
        }));
      } catch {
        setImageError('Não foi possível salvar a imagem selecionada.');
      }
    },
    [setImageBlobPreview]
  );

  const clearCelebrationImage = useCallback(async () => {
    const prevId = configRef.current.celebrationImageId;
    if (prevId) {
      try {
        await deleteMediaBlob(prevId);
      } catch {
        // ignore
      }
    }
    setImageBlobPreview(null);
    setConfig((prev) => ({
      ...prev,
      celebrationImageId: null,
      celebrationImageName: null,
    }));
    setImageError(null);
  }, [setImageBlobPreview]);

  const togglePreviewAudio = useCallback(() => {
    const el = audioElRef.current;
    if (!el || !audioUrlRef.current) return;
    setAudioError(null);
    if (!el.paused) {
      el.pause();
      el.currentTime = 0;
      setAudioPlaying(false);
      setAudioPreviewPlaying(false);
      return;
    }
    el.volume = configRef.current.audioVolume;
    el.currentTime = 0;
    void el
      .play()
      .then(() => {
        setAudioPlaying(true);
        setAudioPreviewPlaying(true);
      })
      .catch(() => {
        setAudioPlaying(false);
        setAudioError('Não foi possível reproduzir este arquivo de áudio.');
      });
  }, []);

  const stopShow = useCallback(() => {
    const wasCountdown = activePhaseRef.current === 'countdown' || manualOverride.mode === 'countdown';
    setManualOverride({ mode: 'none' });
    activePhaseRef.current = 'idle';
    triggeredAudioKeyRef.current = null;
    setPhase('idle');
    setSecondsRemaining(null);
    stopViradaAudio();
    dmxUsbEngine.setViradaShowOverride({ active: false });
    if (wasCountdown && testCountdownSyncedRef.current) {
      testCountdownSyncedRef.current = false;
      callbacksRef.current?.onSyncTestCountdown?.({
        active: false,
        running: false,
        targetTimestamp: null,
      });
    } else {
      testCountdownSyncedRef.current = false;
    }
  }, [manualOverride.mode, stopViradaAudio]);

  const startTest15s = useCallback(() => {
    setAudioError(null);
    stopViradaAudio();
    const endEpochMs = Date.now() + AUDIO_LEAD_MS;
    const key = `test:${endEpochMs}`;
    triggeredCelebrationKeyRef.current = null;
    triggeredImageKeyRef.current = null;
    triggeredAudioKeyRef.current = key;
    testCountdownSyncedRef.current = true;
    setManualOverride({ mode: 'countdown', endEpochMs });
    // Start music immediately since 15s test begins at the 15s audio cue point
    playViradaAudio();
    callbacksRef.current?.onSyncTestCountdown?.({
      active: true,
      running: true,
      durationSeconds: 15,
      remainingSeconds: 15,
      targetTimestamp: endEpochMs,
    });
  }, [playViradaAudio, stopViradaAudio]);

  const startCelebrationNow = useCallback(() => {
    setAudioError(null);
    const now = Date.now();
    const key = `manual:${now}`;
    triggeredCelebrationKeyRef.current = key;
    triggeredAudioKeyRef.current = key;
    testCountdownSyncedRef.current = false;
    setManualOverride({ mode: 'celebration', startedAtEpochMs: now });
    activePhaseRef.current = 'celebration';
    setPhase('celebration');
    setSecondsRemaining(0);
    if (dmxEnabled && !dmxBlackout) {
      dmxUsbEngine.setViradaShowOverride({ active: true, phase: 'celebration', startedAtEpochMs: now });
    }
    playViradaAudio();
    triggerCelebrationImageIfSelected(key);
  }, [dmxEnabled, dmxBlackout, playViradaAudio, triggerCelebrationImageIfSelected]);

  // Stop active show immediately if operator engages DMX Blackout
  useEffect(() => {
    if (dmxEnabled && dmxBlackout && (activePhaseRef.current !== 'idle' || manualOverride.mode !== 'none')) {
      stopShow();
    }
  }, [dmxEnabled, dmxBlackout, manualOverride.mode, stopShow]);

  // Main synchronization ticker (monitors manual test, projector countdown, and target clock)
  useEffect(() => {
    const canDriveDmx = dmxEnabled && !dmxBlackout;

    const tick = () => {
      const now = Date.now();

      if (manualOverride.mode === 'celebration') {
        if (activePhaseRef.current !== 'celebration') {
          activePhaseRef.current = 'celebration';
          setPhase('celebration');
          setSecondsRemaining(0);
        }
        return;
      }

      if (manualOverride.mode === 'countdown') {
        const testKey = `test:${manualOverride.endEpochMs}`;
        const remMs = manualOverride.endEpochMs - now;
        if (remMs <= 0) {
          const startedAt = manualOverride.endEpochMs;
          triggeredCelebrationKeyRef.current = testKey;
          testCountdownSyncedRef.current = false;
          setManualOverride({ mode: 'celebration', startedAtEpochMs: startedAt });
          activePhaseRef.current = 'celebration';
          setPhase('celebration');
          setSecondsRemaining(0);
          if (canDriveDmx) {
            dmxUsbEngine.setViradaShowOverride({
              active: true,
              phase: 'celebration',
              startedAtEpochMs: startedAt,
            });
          }
          if (triggeredAudioKeyRef.current !== testKey) {
            triggeredAudioKeyRef.current = testKey;
            playViradaAudio();
          }
          triggerCelebrationImageIfSelected(testKey);
          return;
        }
        const remSec = Math.ceil(remMs / 1000);
        setSecondsRemaining(remSec);
        if (remMs <= AUDIO_LEAD_MS && triggeredAudioKeyRef.current !== testKey) {
          triggeredAudioKeyRef.current = testKey;
          playViradaAudio();
        }
        if (remMs <= LIGHTS_COUNTDOWN_LEAD_MS) {
          if (activePhaseRef.current !== 'countdown') {
            activePhaseRef.current = 'countdown';
            setPhase('countdown');
            if (canDriveDmx) {
              dmxUsbEngine.setViradaShowOverride({
                active: true,
                phase: 'countdown',
                endEpochMs: manualOverride.endEpochMs,
              });
            }
          }
        } else if (activePhaseRef.current !== 'idle') {
          activePhaseRef.current = 'idle';
          setPhase('idle');
          dmxUsbEngine.setViradaShowOverride({ active: false });
        }
        return;
      }

      if (!configRef.current.enabled) {
        if (activePhaseRef.current !== 'idle') {
          activePhaseRef.current = 'idle';
          setPhase('idle');
          setSecondsRemaining(null);
          dmxUsbEngine.setViradaShowOverride({ active: false });
        }
        return;
      }

      let activeEndMs: number | null = null;
      let activeKey: string | null = null;

      // Priority 1: Active Projector Countdown (liveState.countdown)
      if (
        configRef.current.syncProjectorCountdown &&
        liveState.countdown.active &&
        liveState.countdown.running &&
        liveState.countdown.targetTimestamp
      ) {
        activeEndMs = liveState.countdown.targetTimestamp;
        activeKey = `proj:${activeEndMs}`;
      } else if (configRef.current.useTargetTime) {
        // Priority 2: Scheduled target time clock (HH:MM)
        if (!clockTargetRef.current || clockTargetRef.current.hhmm !== configRef.current.targetTime) {
          const nextMs = computeNextTargetEpochMs(configRef.current.targetTime, now);
          clockTargetRef.current = nextMs ? { hhmm: configRef.current.targetTime, endEpochMs: nextMs } : null;
        }
        if (clockTargetRef.current) {
          activeEndMs = clockTargetRef.current.endEpochMs;
          activeKey = `clock:${activeEndMs}`;
        }
      }

      if (activeEndMs === null || activeKey === null) {
        if (triggeredAudioKeyRef.current?.startsWith('proj:')) {
          triggeredAudioKeyRef.current = null;
          stopViradaAudio();
        }
        if (activePhaseRef.current !== 'idle') {
          activePhaseRef.current = 'idle';
          setPhase('idle');
          setSecondsRemaining(null);
          dmxUsbEngine.setViradaShowOverride({ active: false });
        }
        return;
      }

      const remMs = activeEndMs - now;
      if (remMs <= 0 && remMs > -180_000) {
        if (triggeredCelebrationKeyRef.current !== activeKey) {
          triggeredCelebrationKeyRef.current = activeKey;
          setManualOverride({ mode: 'celebration', startedAtEpochMs: activeEndMs });
          activePhaseRef.current = 'celebration';
          setPhase('celebration');
          setSecondsRemaining(0);
          if (canDriveDmx) {
            dmxUsbEngine.setViradaShowOverride({
              active: true,
              phase: 'celebration',
              startedAtEpochMs: activeEndMs,
            });
          }
          if (triggeredAudioKeyRef.current !== activeKey) {
            triggeredAudioKeyRef.current = activeKey;
            playViradaAudio();
          }
          triggerCelebrationImageIfSelected(activeKey);
        }
        return;
      }

      // From 15 seconds remaining: start playing the selected music!
      if (remMs > 0 && remMs <= AUDIO_LEAD_MS && triggeredAudioKeyRef.current !== activeKey) {
        triggeredAudioKeyRef.current = activeKey;
        playViradaAudio();
      }

      // From 10 seconds remaining: DMX final beats on/off at max brightness
      if (remMs > 0 && remMs <= LIGHTS_COUNTDOWN_LEAD_MS) {
        setSecondsRemaining(Math.ceil(remMs / 1000));
        if (activePhaseRef.current !== 'countdown') {
          activePhaseRef.current = 'countdown';
          setPhase('countdown');
          if (canDriveDmx) {
            dmxUsbEngine.setViradaShowOverride({
              active: true,
              phase: 'countdown',
              endEpochMs: activeEndMs,
            });
          }
        }
      } else {
        const shouldShowRem =
          remMs > 0 &&
          (configRef.current.useTargetTime ||
            (configRef.current.syncProjectorCountdown && remMs <= AUDIO_LEAD_MS));
        setSecondsRemaining(shouldShowRem ? Math.ceil(remMs / 1000) : null);
        if (activePhaseRef.current !== 'idle') {
          activePhaseRef.current = 'idle';
          setPhase('idle');
          dmxUsbEngine.setViradaShowOverride({ active: false });
        }
      }
    };

    tick();
    const id = window.setInterval(tick, 50);
    return () => window.clearInterval(id);
  }, [
    manualOverride,
    dmxEnabled,
    dmxBlackout,
    liveState.countdown.active,
    liveState.countdown.running,
    liveState.countdown.targetTimestamp,
    playViradaAudio,
    stopViradaAudio,
    triggerCelebrationImageIfSelected,
  ]);

  return {
    config,
    phase,
    secondsRemaining,
    audioReady,
    audioPlaying,
    audioPreviewPlaying,
    audioError,
    imageReady,
    imagePreviewUrl,
    imageError,
    testRunning: manualOverride.mode !== 'none',
    updateConfig,
    selectAudioFile,
    clearAudioFile,
    selectCelebrationImageFile,
    clearCelebrationImage,
    togglePreviewAudio,
    unlockAudio,
    startTest15s,
    startCelebrationNow,
    stopShow,
  };
}
