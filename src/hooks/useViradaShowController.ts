import { useCallback, useEffect, useRef, useState } from 'react';
import { dmxUsbEngine } from '../lib/dmxUsbDriver';
import { deleteMediaBlob, loadMediaBlob, saveMediaBlob } from '../lib/mediaStorage';
import type { LiveOutputState, MediaFitMode } from '../types/worship';

const VIRADA_STORAGE_KEY = 'lumina_virada_show_v1';
const VIRADA_AUDIO_MEDIA_ID = 'virada_show_audio_v1';
const LIGHTS_COUNTDOWN_LEAD_MS = 10_000;
const LIGHTS_PREARM_MS = 10_200;

export type ViradaLightReturnMode = 'duration' | 'audio-end';

export interface ViradaShowConfig {
  enabled: boolean;
  syncProjectorCountdown: boolean;
  useTargetTime: boolean;
  targetTime: string; // HH:MM
  autoStartCountdownEnabled: boolean;
  countdownStartTime: string; // HH:MM (e.g. '23:50')
  audioFileName: string | null;
  audioVolume: number; // 0..1
  audioStartLeadSec: number; // 0..300 seconds before 00:00
  audioStartOffsetSec: number; // 0..3600 seconds inside the selected audio track
  audioFadeInSec: number; // 0..30 seconds smooth entry fade
  audioFadeOutSec: number; // 0..30 seconds smooth exit fade
  lightReturnMode: ViradaLightReturnMode;
  lightShowDurationSec: number; // 5..600 seconds after 00:00
  celebrationImageId: string | null;
  celebrationImageName: string | null;
  celebrationImageFit: MediaFitMode;
}

const DEFAULT_VIRADA_CONFIG: ViradaShowConfig = {
  enabled: true,
  syncProjectorCountdown: true,
  useTargetTime: false,
  targetTime: '00:00',
  autoStartCountdownEnabled: false,
  countdownStartTime: '23:50',
  audioFileName: null,
  audioVolume: 0.9,
  audioStartLeadSec: 15,
  audioStartOffsetSec: 0,
  audioFadeInSec: 2,
  audioFadeOutSec: 3,
  lightReturnMode: 'duration',
  lightShowDurationSec: 30,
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
      autoStartCountdownEnabled:
        typeof parsed.autoStartCountdownEnabled === 'boolean'
          ? parsed.autoStartCountdownEnabled
          : DEFAULT_VIRADA_CONFIG.autoStartCountdownEnabled,
      countdownStartTime:
        typeof parsed.countdownStartTime === 'string' && /^\d{2}:\d{2}$/.test(parsed.countdownStartTime)
          ? parsed.countdownStartTime
          : DEFAULT_VIRADA_CONFIG.countdownStartTime,
      audioFileName: typeof parsed.audioFileName === 'string' ? parsed.audioFileName : null,
      audioVolume:
        typeof parsed.audioVolume === 'number' && Number.isFinite(parsed.audioVolume)
          ? Math.max(0, Math.min(1, parsed.audioVolume))
          : 0.9,
      audioStartLeadSec:
        typeof parsed.audioStartLeadSec === 'number' && Number.isFinite(parsed.audioStartLeadSec)
          ? Math.max(0, Math.min(300, Math.round(parsed.audioStartLeadSec)))
          : DEFAULT_VIRADA_CONFIG.audioStartLeadSec,
      audioStartOffsetSec:
        typeof parsed.audioStartOffsetSec === 'number' && Number.isFinite(parsed.audioStartOffsetSec)
          ? Math.max(0, Math.min(3600, Math.round(parsed.audioStartOffsetSec)))
          : DEFAULT_VIRADA_CONFIG.audioStartOffsetSec,
      audioFadeInSec:
        typeof parsed.audioFadeInSec === 'number' && Number.isFinite(parsed.audioFadeInSec)
          ? Math.max(0, Math.min(30, Math.round(parsed.audioFadeInSec * 10) / 10))
          : DEFAULT_VIRADA_CONFIG.audioFadeInSec,
      audioFadeOutSec:
        typeof parsed.audioFadeOutSec === 'number' && Number.isFinite(parsed.audioFadeOutSec)
          ? Math.max(0, Math.min(30, Math.round(parsed.audioFadeOutSec * 10) / 10))
          : DEFAULT_VIRADA_CONFIG.audioFadeOutSec,
      lightReturnMode:
        parsed.lightReturnMode === 'audio-end' ? 'audio-end' : DEFAULT_VIRADA_CONFIG.lightReturnMode,
      lightShowDurationSec:
        typeof parsed.lightShowDurationSec === 'number' && Number.isFinite(parsed.lightShowDurationSec)
          ? Math.max(5, Math.min(600, Math.round(parsed.lightShowDurationSec)))
          : DEFAULT_VIRADA_CONFIG.lightShowDurationSec,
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

function computeCountdownStartBeforeTarget(startHhmm: string, targetEpochMs: number): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(startHhmm);
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour > 23 || minute > 59) {
    return null;
  }
  const d = new Date(targetEpochMs);
  d.setHours(hour, minute, 0, 0);
  if (d.getTime() >= targetEpochMs) {
    d.setDate(d.getDate() - 1);
  }
  const diff = targetEpochMs - d.getTime();
  // Prevent degenerate same-minute 24h offset
  if (diff <= 0 || diff >= 23 * 3600_000) {
    return null;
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
  onAutoStartCountdown?: (payload: {
    targetTime: string;
    targetTimestamp: number;
    durationSeconds: number;
    remainingSeconds: number;
  }) => void;
}

export interface ViradaShowController {
  config: ViradaShowConfig;
  phase: ViradaRuntimePhase;
  secondsRemaining: number | null;
  countdownStartSecondsRemaining: number | null;
  celebrationLightsRemainingSec: number | null;
  lightsShowingVirada: boolean;
  audioReady: boolean;
  audioPlaying: boolean;
  audioPreviewPlaying: boolean;
  audioFadingOut: boolean;
  audioDurationSec: number | null;
  audioError: string | null;
  imageReady: boolean;
  imagePreviewUrl: string | null;
  imageError: string | null;
  testRunning: boolean;
  testDurationSec: number;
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
  const [countdownStartSecondsRemaining, setCountdownStartSecondsRemaining] = useState<number | null>(
    null
  );
  const [celebrationLightsRemainingSec, setCelebrationLightsRemainingSec] = useState<number | null>(
    null
  );
  const [lightsShowingVirada, setLightsShowingVirada] = useState<boolean>(false);
  const [audioReady, setAudioReady] = useState<boolean>(false);
  const [audioPlaying, setAudioPlaying] = useState<boolean>(false);
  const [audioPreviewPlaying, setAudioPreviewPlaying] = useState<boolean>(false);
  const [audioFadingOut, setAudioFadingOut] = useState<boolean>(false);
  const [audioDurationSec, setAudioDurationSec] = useState<number | null>(null);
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
  const audioEnvelopeTimerRef = useRef<number | null>(null);
  const audioPlayStartedMsRef = useRef<number>(0);
  const audioFadeOutStateRef = useRef<{
    active: boolean;
    startedAtMs: number;
    durationMs: number;
    startGain01: number;
  } | null>(null);
  const currentGain01Ref = useRef<number>(1);
  const imagePreviewUrlRef = useRef<string | null>(null);
  const configRef = useRef<ViradaShowConfig>(config);
  configRef.current = config;

  const callbacksRef = useRef<ViradaShowControllerCallbacks | undefined>(callbacks);
  callbacksRef.current = callbacks;

  const activePhaseRef = useRef<ViradaRuntimePhase>('idle');
  const celebrationLightsActiveRef = useRef<boolean>(false);
  const triggeredAudioKeyRef = useRef<string | null>(null);
  const triggeredCelebrationKeyRef = useRef<string | null>(null);
  const triggeredImageKeyRef = useRef<string | null>(null);
  const triggeredAutoStartKeyRef = useRef<string | null>(null);
  const testCountdownSyncedRef = useRef<boolean>(false);
  const clockTargetRef = useRef<{ hhmm: string; endEpochMs: number } | null>(null);

  const liveCountdownStateRef = useRef({
    active: liveState.countdown.active,
    running: liveState.countdown.running,
  });
  liveCountdownStateRef.current = {
    active: liveState.countdown.active,
    running: liveState.countdown.running,
  };

  useEffect(() => {
    saveViradaConfig(config);
    if (
      audioElRef.current &&
      audioEnvelopeTimerRef.current === null &&
      !audioFadeOutStateRef.current?.active
    ) {
      audioElRef.current.volume = config.audioVolume;
    }
  }, [config]);

  const setAudioBlobUrl = useCallback((blob: Blob | null) => {
    if (audioEnvelopeTimerRef.current !== null) {
      window.clearInterval(audioEnvelopeTimerRef.current);
      audioEnvelopeTimerRef.current = null;
    }
    audioFadeOutStateRef.current = null;
    currentGain01Ref.current = 1;
    setAudioFadingOut(false);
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
    setAudioDurationSec(null);
    if (!blob) {
      setAudioReady(false);
      return;
    }
    const url = URL.createObjectURL(blob);
    audioUrlRef.current = url;
    if (!audioElRef.current) {
      const el = new Audio();
      el.preload = 'auto';
      el.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(el.duration) && el.duration > 0) {
          const dur = Math.floor(el.duration);
          setAudioDurationSec(dur);
          if (configRef.current.audioStartOffsetSec > dur) {
            const clamped = Math.max(0, dur - 1);
            setConfig((prev) => ({ ...prev, audioStartOffsetSec: clamped }));
          }
        }
      });
      el.addEventListener('play', () => {
        setAudioPlaying(true);
      });
      el.addEventListener('pause', () => {
        setAudioPlaying(false);
      });
      el.addEventListener('ended', () => {
        if (audioEnvelopeTimerRef.current !== null) {
          window.clearInterval(audioEnvelopeTimerRef.current);
          audioEnvelopeTimerRef.current = null;
        }
        audioFadeOutStateRef.current = null;
        currentGain01Ref.current = 1;
        el.volume = configRef.current.audioVolume;
        setAudioFadingOut(false);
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
      if (audioEnvelopeTimerRef.current !== null) {
        window.clearInterval(audioEnvelopeTimerRef.current);
        audioEnvelopeTimerRef.current = null;
      }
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

  const getSafeAudioStartOffset = useCallback((el: HTMLAudioElement, rawOffsetSec: number): number => {
    const requested = Math.max(0, rawOffsetSec || 0);
    if (Number.isFinite(el.duration) && el.duration > 1) {
      return Math.min(requested, Math.max(0, el.duration - 0.5));
    }
    return requested;
  }, []);

  const seekAudioStart = useCallback(
    (el: HTMLAudioElement, rawOffsetSec: number) => {
      const target = getSafeAudioStartOffset(el, rawOffsetSec);
      if (el.readyState >= 1) {
        try {
          el.currentTime = target;
        } catch {
          // ignore seek failure before media buffer
        }
        return;
      }
      const onMeta = () => {
        el.removeEventListener('loadedmetadata', onMeta);
        try {
          el.currentTime = getSafeAudioStartOffset(el, rawOffsetSec);
        } catch {
          // ignore
        }
      };
      el.addEventListener('loadedmetadata', onMeta);
    },
    [getSafeAudioStartOffset]
  );

  const stopEnvelopeTimer = useCallback(() => {
    if (audioEnvelopeTimerRef.current !== null) {
      window.clearInterval(audioEnvelopeTimerRef.current);
      audioEnvelopeTimerRef.current = null;
    }
    audioFadeOutStateRef.current = null;
    setAudioFadingOut(false);
  }, []);

  const stepAudioEnvelope = useCallback(() => {
    const el = audioElRef.current;
    if (!el || el.paused || el.ended) {
      stopEnvelopeTimer();
      return;
    }
    const now = performance.now();
    const cfg = configRef.current;
    const baseVol = Math.max(0, Math.min(1, cfg.audioVolume));

    // Perceptual fade-in multiplier (0..1)
    let fadeInFactor = 1;
    const fadeInMs = Math.max(0, cfg.audioFadeInSec) * 1000;
    if (fadeInMs > 0) {
      const elapsed = Math.max(0, now - audioPlayStartedMsRef.current);
      if (elapsed < fadeInMs) {
        fadeInFactor = Math.pow(elapsed / fadeInMs, 1.5);
      }
    }

    // Manual stop fade-out takes priority if active
    const manualFadeOut = audioFadeOutStateRef.current;
    if (manualFadeOut && manualFadeOut.active) {
      const elapsedOut = Math.max(0, now - manualFadeOut.startedAtMs);
      const t = Math.max(0, 1 - elapsedOut / Math.max(50, manualFadeOut.durationMs));
      const gain01 = manualFadeOut.startGain01 * Math.pow(t, 1.5);
      currentGain01Ref.current = gain01;
      el.volume = Math.max(0, Math.min(1, baseVol * gain01));
      if (t <= 0.005) {
        stopEnvelopeTimer();
        el.pause();
        seekAudioStart(el, cfg.audioStartOffsetSec);
        el.volume = baseVol;
        currentGain01Ref.current = 1;
        setAudioPlaying(false);
        setAudioPreviewPlaying(false);
      }
      return;
    }

    // Automatic track-end fade-out when approaching end of audio file
    let trackEndFactor = 1;
    const fadeOutSec = Math.max(0, cfg.audioFadeOutSec);
    if (fadeOutSec > 0 && Number.isFinite(el.duration) && el.duration > 1.5) {
      const remainingTrackSec = Math.max(0, el.duration - el.currentTime);
      if (remainingTrackSec < fadeOutSec) {
        trackEndFactor = Math.pow(Math.max(0, remainingTrackSec / fadeOutSec), 1.5);
      }
    }

    const gain01 = Math.max(0, Math.min(1, fadeInFactor * trackEndFactor));
    currentGain01Ref.current = gain01;
    el.volume = Math.max(0, Math.min(1, baseVol * gain01));
  }, [seekAudioStart, stopEnvelopeTimer]);

  const startAudioEnvelope = useCallback(() => {
    stopEnvelopeTimer();
    audioPlayStartedMsRef.current = performance.now();
    const fadeInMs = Math.max(0, configRef.current.audioFadeInSec) * 1000;
    const el = audioElRef.current;
    if (el) {
      currentGain01Ref.current = fadeInMs > 0 ? 0 : 1;
      el.volume = fadeInMs > 0 ? 0 : configRef.current.audioVolume;
    }
    audioEnvelopeTimerRef.current = window.setInterval(stepAudioEnvelope, 25);
  }, [stepAudioEnvelope, stopEnvelopeTimer]);

  const unlockAudio = useCallback(() => {
    const el = audioElRef.current;
    if (!el || !audioUrlRef.current || !el.paused) return;
    const offsetSec = configRef.current.audioStartOffsetSec;
    try {
      const prevVol = el.volume;
      el.volume = 0;
      seekAudioStart(el, offsetSec);
      const p = el.play();
      if (p) {
        void p
          .then(() => {
            if (triggeredAudioKeyRef.current === null && activePhaseRef.current === 'idle') {
              el.pause();
              seekAudioStart(el, configRef.current.audioStartOffsetSec);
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
  }, [seekAudioStart]);

  const playViradaAudio = useCallback(() => {
    const el = audioElRef.current;
    if (!el || !audioUrlRef.current) return;
    setAudioPreviewPlaying(false);
    setAudioError(null);
    seekAudioStart(el, configRef.current.audioStartOffsetSec);
    startAudioEnvelope();
    void el
      .play()
      .then(() => {
        setAudioPlaying(true);
      })
      .catch(() => {
        stopEnvelopeTimer();
        setAudioPlaying(false);
        setAudioError(
          'O navegador bloqueou o som automático. Clique em Ouvir uma vez para liberar.'
        );
      });
  }, [seekAudioStart, startAudioEnvelope, stopEnvelopeTimer]);

  const stopViradaAudio = useCallback(
    (options?: { immediate?: boolean }) => {
      const el = audioElRef.current;
      const fadeOutMs = Math.max(0, configRef.current.audioFadeOutSec) * 1000;
      if (
        !options?.immediate &&
        el &&
        !el.paused &&
        !el.ended &&
        fadeOutMs >= 150 &&
        !audioFadeOutStateRef.current?.active
      ) {
        audioFadeOutStateRef.current = {
          active: true,
          startedAtMs: performance.now(),
          durationMs: fadeOutMs,
          startGain01: Math.max(0.05, currentGain01Ref.current),
        };
        setAudioFadingOut(true);
        if (audioEnvelopeTimerRef.current === null) {
          audioEnvelopeTimerRef.current = window.setInterval(stepAudioEnvelope, 25);
        }
        return;
      }

      stopEnvelopeTimer();
      currentGain01Ref.current = 1;
      if (el) {
        el.pause();
        seekAudioStart(el, configRef.current.audioStartOffsetSec);
        el.volume = configRef.current.audioVolume;
      }
      setAudioPlaying(false);
      setAudioPreviewPlaying(false);
    },
    [seekAudioStart, stepAudioEnvelope, stopEnvelopeTimer]
  );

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

  const updateConfig = useCallback(
    (patch: Partial<ViradaShowConfig>) => {
      if (
        patch.autoStartCountdownEnabled === true ||
        patch.useTargetTime === true ||
        patch.countdownStartTime !== undefined ||
        patch.targetTime !== undefined
      ) {
        unlockAudio();
      }
      if (
        patch.audioStartOffsetSec !== undefined &&
        audioPreviewPlaying &&
        audioElRef.current &&
        !audioElRef.current.paused
      ) {
        seekAudioStart(audioElRef.current, patch.audioStartOffsetSec);
      }
      setConfig((prev) => {
        const next: ViradaShowConfig = {
          ...prev,
          ...patch,
          // Enabling scheduled countdown start automatically activates target-time mode
          useTargetTime:
            patch.autoStartCountdownEnabled === true
              ? true
              : patch.useTargetTime !== undefined
                ? patch.useTargetTime
                : prev.useTargetTime,
        };
        if (patch.targetTime !== undefined && patch.targetTime !== prev.targetTime) {
          clockTargetRef.current = null;
          triggeredCelebrationKeyRef.current = null;
          triggeredAudioKeyRef.current = null;
          triggeredImageKeyRef.current = null;
          triggeredAutoStartKeyRef.current = null;
        }
        if (
          (patch.countdownStartTime !== undefined &&
            patch.countdownStartTime !== prev.countdownStartTime) ||
          (patch.autoStartCountdownEnabled === true && !prev.autoStartCountdownEnabled)
        ) {
          triggeredAutoStartKeyRef.current = null;
        }
        return next;
      });
    },
    [audioPreviewPlaying, seekAudioStart, unlockAudio]
  );

  const selectAudioFile = useCallback(
    async (file: File) => {
      try {
        setAudioError(null);
        await saveMediaBlob(VIRADA_AUDIO_MEDIA_ID, file);
        setAudioBlobUrl(file);
        setConfig((prev) => ({
          ...prev,
          audioFileName: file.name,
          audioStartOffsetSec: 0,
        }));
      } catch {
        setAudioError('Não foi possível salvar o arquivo de áudio neste computador.');
      }
    },
    [setAudioBlobUrl]
  );

  const clearAudioFile = useCallback(async () => {
    stopViradaAudio({ immediate: true });
    try {
      await deleteMediaBlob(VIRADA_AUDIO_MEDIA_ID);
    } catch {
      // ignore
    }
    setAudioBlobUrl(null);
    setConfig((prev) => ({ ...prev, audioFileName: null, audioStartOffsetSec: 0 }));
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
      stopViradaAudio({ immediate: Boolean(audioFadeOutStateRef.current?.active) });
      return;
    }
    seekAudioStart(el, configRef.current.audioStartOffsetSec);
    startAudioEnvelope();
    void el
      .play()
      .then(() => {
        setAudioPlaying(true);
        setAudioPreviewPlaying(true);
      })
      .catch(() => {
        stopEnvelopeTimer();
        setAudioPlaying(false);
        setAudioError('Não foi possível reproduzir este arquivo de áudio.');
      });
  }, [seekAudioStart, startAudioEnvelope, stopEnvelopeTimer, stopViradaAudio]);

  const stopShow = useCallback(() => {
    const wasCountdown = activePhaseRef.current === 'countdown' || manualOverride.mode === 'countdown';
    setManualOverride({ mode: 'none' });
    activePhaseRef.current = 'idle';
    celebrationLightsActiveRef.current = false;
    triggeredAudioKeyRef.current = null;
    setPhase('idle');
    setSecondsRemaining(null);
    setCelebrationLightsRemainingSec(null);
    setLightsShowingVirada(false);
    stopViradaAudio({ immediate: Boolean(audioFadeOutStateRef.current?.active) });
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

  const testDurationSec =
    config.audioStartLeadSec > 15 ? Math.min(45, config.audioStartLeadSec + 3) : 15;

  const startTest15s = useCallback(() => {
    setAudioError(null);
    stopViradaAudio({ immediate: true });
    const leadSec = configRef.current.audioStartLeadSec;
    const durSec = leadSec > 15 ? Math.min(45, leadSec + 3) : 15;
    const endEpochMs = Date.now() + durSec * 1000;
    const key = `test:${endEpochMs}`;
    triggeredCelebrationKeyRef.current = null;
    triggeredImageKeyRef.current = null;
    triggeredAudioKeyRef.current = null;
    testCountdownSyncedRef.current = true;
    setManualOverride({ mode: 'countdown', endEpochMs });
    if (leadSec >= durSec) {
      triggeredAudioKeyRef.current = key;
      playViradaAudio();
    } else {
      unlockAudio();
    }
    callbacksRef.current?.onSyncTestCountdown?.({
      active: true,
      running: true,
      durationSeconds: durSec,
      remainingSeconds: durSec,
      targetTimestamp: endEpochMs,
    });
  }, [playViradaAudio, stopViradaAudio, unlockAudio]);

  const startCelebrationNow = useCallback(() => {
    setAudioError(null);
    const now = Date.now();
    const key = `manual:${now}`;
    triggeredCelebrationKeyRef.current = key;
    triggeredAudioKeyRef.current = key;
    testCountdownSyncedRef.current = false;
    celebrationLightsActiveRef.current = true;
    setManualOverride({ mode: 'celebration', startedAtEpochMs: now });
    activePhaseRef.current = 'celebration';
    setPhase('celebration');
    setSecondsRemaining(0);
    setCelebrationLightsRemainingSec(
      configRef.current.lightReturnMode === 'duration' ? configRef.current.lightShowDurationSec : null
    );
    if (dmxEnabled && !dmxBlackout) {
      setLightsShowingVirada(true);
      dmxUsbEngine.setViradaShowOverride({ active: true, phase: 'celebration', startedAtEpochMs: now });
    } else {
      setLightsShowingVirada(false);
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

  // Main synchronization ticker (monitors scheduled start, test, projector countdown, audio cue & DMX return)
  useEffect(() => {
    const canDriveDmx = dmxEnabled && !dmxBlackout;

    const tick = () => {
      const now = Date.now();
      const cfg = configRef.current;
      const audioLeadMs = Math.max(0, cfg.audioStartLeadSec * 1000);

      if (manualOverride.mode === 'celebration') {
        if (activePhaseRef.current !== 'celebration') {
          activePhaseRef.current = 'celebration';
          setPhase('celebration');
          setSecondsRemaining(0);
        }

        const elapsedMs = Math.max(0, now - manualOverride.startedAtEpochMs);
        const audioEl = audioElRef.current;
        const hasAudioTrack = Boolean(cfg.audioFileName && audioUrlRef.current);
        const isAudioStillPlaying = Boolean(audioEl && !audioEl.paused && !audioEl.ended);

        let shouldLightsStayActive = false;
        if (celebrationLightsActiveRef.current) {
          if (cfg.lightReturnMode === 'audio-end' && hasAudioTrack) {
            // Allow 1200ms startup grace for audio play() promise to resolve before checking paused
            shouldLightsStayActive = isAudioStillPlaying || elapsedMs < 1200;
            setCelebrationLightsRemainingSec(null);
          } else {
            const targetDurMs = Math.max(5, cfg.lightShowDurationSec) * 1000;
            const remLightsMs = targetDurMs - elapsedMs;
            shouldLightsStayActive = remLightsMs > 0;
            setCelebrationLightsRemainingSec(
              remLightsMs > 0 ? Math.ceil(remLightsMs / 1000) : 0
            );
          }

          if (!shouldLightsStayActive) {
            celebrationLightsActiveRef.current = false;
            setLightsShowingVirada(false);
            setCelebrationLightsRemainingSec(null);
            dmxUsbEngine.setViradaShowOverride({ active: false });
          } else if (canDriveDmx) {
            setLightsShowingVirada(true);
          }
        }

        // Exit celebration mode once BOTH DMX lights returned to normal AND music finished
        if (!celebrationLightsActiveRef.current && (!isAudioStillPlaying || !hasAudioTrack)) {
          activePhaseRef.current = 'idle';
          setPhase('idle');
          setSecondsRemaining(null);
          setManualOverride({ mode: 'none' });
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
          celebrationLightsActiveRef.current = true;
          setManualOverride({ mode: 'celebration', startedAtEpochMs: startedAt });
          activePhaseRef.current = 'celebration';
          setPhase('celebration');
          setSecondsRemaining(0);
          if (canDriveDmx) {
            setLightsShowingVirada(true);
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
        if (audioLeadMs > 0 && remMs <= audioLeadMs && triggeredAudioKeyRef.current !== testKey) {
          triggeredAudioKeyRef.current = testKey;
          playViradaAudio();
        }
        if (remMs <= LIGHTS_PREARM_MS) {
          if (activePhaseRef.current !== 'countdown') {
            activePhaseRef.current = 'countdown';
            setPhase('countdown');
            if (canDriveDmx) {
              setLightsShowingVirada(true);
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
          setLightsShowingVirada(false);
          dmxUsbEngine.setViradaShowOverride({ active: false });
        }
        return;
      }

      if (!cfg.enabled) {
        setCountdownStartSecondsRemaining(null);
        if (activePhaseRef.current !== 'idle') {
          activePhaseRef.current = 'idle';
          setPhase('idle');
          setSecondsRemaining(null);
          setLightsShowingVirada(false);
          dmxUsbEngine.setViradaShowOverride({ active: false });
        }
        return;
      }

      // Compute scheduled clock target whenever Hora da Virada or scheduled start is enabled
      let clockEndMs: number | null = null;
      if (cfg.useTargetTime || cfg.autoStartCountdownEnabled) {
        if (!clockTargetRef.current || clockTargetRef.current.hhmm !== cfg.targetTime) {
          const nextMs = computeNextTargetEpochMs(cfg.targetTime, now);
          clockTargetRef.current = nextMs ? { hhmm: cfg.targetTime, endEpochMs: nextMs } : null;
        }
        if (clockTargetRef.current) {
          clockEndMs = clockTargetRef.current.endEpochMs;
        }
      }

      // Scheduled automatic projector countdown start (e.g. open countdown on Telão at 23:50)
      if (cfg.autoStartCountdownEnabled && clockEndMs !== null) {
        const startEpochMs = computeCountdownStartBeforeTarget(cfg.countdownStartTime, clockEndMs);
        const autoKey = `clock:${clockEndMs}`;
        if (startEpochMs !== null) {
          if (now < startEpochMs) {
            setCountdownStartSecondsRemaining(Math.ceil((startEpochMs - now) / 1000));
          } else {
            setCountdownStartSecondsRemaining(null);
            if (now < clockEndMs && triggeredAutoStartKeyRef.current !== autoKey) {
              triggeredAutoStartKeyRef.current = autoKey;
              if (!liveCountdownStateRef.current.active || !liveCountdownStateRef.current.running) {
                const remSecs = Math.max(1, Math.ceil((clockEndMs - now) / 1000));
                callbacksRef.current?.onAutoStartCountdown?.({
                  targetTime: cfg.targetTime,
                  targetTimestamp: clockEndMs,
                  durationSeconds: remSecs,
                  remainingSeconds: remSecs,
                });
              }
            }
          }
        } else {
          setCountdownStartSecondsRemaining(null);
        }
      } else {
        setCountdownStartSecondsRemaining(null);
      }

      let activeEndMs: number | null = null;
      let activeKey: string | null = null;

      // Priority 1: Active Projector Countdown (liveState.countdown)
      if (
        cfg.syncProjectorCountdown &&
        liveState.countdown.active &&
        liveState.countdown.running &&
        liveState.countdown.targetTimestamp
      ) {
        activeEndMs = liveState.countdown.targetTimestamp;
        activeKey = `proj:${activeEndMs}`;
      } else if (cfg.useTargetTime && clockEndMs !== null) {
        // Priority 2: Scheduled target time clock (HH:MM)
        activeEndMs = clockEndMs;
        activeKey = `clock:${activeEndMs}`;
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
          setLightsShowingVirada(false);
          dmxUsbEngine.setViradaShowOverride({ active: false });
        }
        return;
      }

      const remMs = activeEndMs - now;
      if (remMs <= 0 && remMs > -180_000) {
        if (triggeredCelebrationKeyRef.current !== activeKey) {
          triggeredCelebrationKeyRef.current = activeKey;
          celebrationLightsActiveRef.current = true;
          setManualOverride({ mode: 'celebration', startedAtEpochMs: activeEndMs });
          activePhaseRef.current = 'celebration';
          setPhase('celebration');
          setSecondsRemaining(0);
          if (canDriveDmx) {
            setLightsShowingVirada(true);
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

      // From configured lead seconds remaining: start playing the selected music!
      if (audioLeadMs > 0 && remMs > 0 && remMs <= audioLeadMs && triggeredAudioKeyRef.current !== activeKey) {
        triggeredAudioKeyRef.current = activeKey;
        playViradaAudio();
      }

      // Pre-arm DMX engine 200ms early so the first flash at exact 10.000s locks to the digit
      if (remMs > 0 && remMs <= LIGHTS_PREARM_MS) {
        setSecondsRemaining(Math.min(10, Math.ceil(remMs / 1000)));
        if (activePhaseRef.current !== 'countdown') {
          activePhaseRef.current = 'countdown';
          setPhase('countdown');
          if (canDriveDmx) {
            setLightsShowingVirada(true);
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
          (cfg.useTargetTime ||
            (cfg.syncProjectorCountdown && remMs <= Math.max(LIGHTS_COUNTDOWN_LEAD_MS, audioLeadMs)));
        setSecondsRemaining(shouldShowRem ? Math.ceil(remMs / 1000) : null);
        if (activePhaseRef.current !== 'idle') {
          activePhaseRef.current = 'idle';
          setPhase('idle');
          setLightsShowingVirada(false);
          dmxUsbEngine.setViradaShowOverride({ active: false });
        }
      }
    };

    tick();
    const id = window.setInterval(tick, 35);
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
    countdownStartSecondsRemaining,
    celebrationLightsRemainingSec,
    lightsShowingVirada,
    audioReady,
    audioPlaying,
    audioPreviewPlaying,
    audioFadingOut,
    audioDurationSec,
    audioError,
    imageReady,
    imagePreviewUrl,
    imageError,
    testRunning: manualOverride.mode !== 'none',
    testDurationSec,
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
