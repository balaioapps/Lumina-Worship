import { useCallback, useEffect, useRef, useState } from 'react';
import { dmxUsbEngine } from '../lib/dmxUsbDriver';
import { deleteMediaBlob, loadMediaBlob, saveMediaBlob } from '../lib/mediaStorage';
import type { LiveOutputState } from '../types/worship';

const VIRADA_STORAGE_KEY = 'lumina_virada_show_v1';
const VIRADA_AUDIO_MEDIA_ID = 'virada_show_audio_v1';

export interface ViradaShowConfig {
  enabled: boolean;
  syncProjectorCountdown: boolean;
  useTargetTime: boolean;
  targetTime: string; // HH:MM
  audioFileName: string | null;
  audioVolume: number; // 0..1
}

const DEFAULT_VIRADA_CONFIG: ViradaShowConfig = {
  enabled: true,
  syncProjectorCountdown: true,
  useTargetTime: false,
  targetTime: '00:00',
  audioFileName: null,
  audioVolume: 0.9,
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

export interface ViradaShowController {
  config: ViradaShowConfig;
  phase: ViradaRuntimePhase;
  secondsRemaining: number | null;
  audioReady: boolean;
  audioPreviewPlaying: boolean;
  audioError: string | null;
  testRunning: boolean;
  updateConfig: (patch: Partial<ViradaShowConfig>) => void;
  selectAudioFile: (file: File) => Promise<void>;
  clearAudioFile: () => Promise<void>;
  togglePreviewAudio: () => void;
  startTest15s: () => void;
  startCelebrationNow: () => void;
  stopShow: () => void;
}

export function useViradaShowController(
  liveState: LiveOutputState,
  dmxEnabled: boolean,
  dmxBlackout: boolean
): ViradaShowController {
  const [config, setConfig] = useState<ViradaShowConfig>(() => loadViradaConfig());
  const [phase, setPhase] = useState<ViradaRuntimePhase>('idle');
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(null);
  const [audioReady, setAudioReady] = useState<boolean>(false);
  const [audioPreviewPlaying, setAudioPreviewPlaying] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [manualOverride, setManualOverride] = useState<
    | { mode: 'none' }
    | { mode: 'countdown'; endEpochMs: number }
    | { mode: 'celebration'; startedAtEpochMs: number }
  >({ mode: 'none' });

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const configRef = useRef<ViradaShowConfig>(config);
  configRef.current = config;

  const activePhaseRef = useRef<ViradaRuntimePhase>('idle');
  const triggeredCelebrationKeyRef = useRef<string | null>(null);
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
      el.addEventListener('ended', () => {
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

  const playViradaAudio = useCallback(() => {
    const el = audioElRef.current;
    if (!el || !audioUrlRef.current) return;
    el.volume = configRef.current.audioVolume;
    el.currentTime = 0;
    void el.play().catch(() => {
      setAudioError('O navegador bloqueou o som automático. Clique em Testar Som uma vez para liberar.');
    });
  }, []);

  const stopViradaAudio = useCallback(() => {
    const el = audioElRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setAudioPreviewPlaying(false);
  }, []);

  const updateConfig = useCallback((patch: Partial<ViradaShowConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      if (patch.targetTime !== undefined && patch.targetTime !== prev.targetTime) {
        clockTargetRef.current = null;
        triggeredCelebrationKeyRef.current = null;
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

  const togglePreviewAudio = useCallback(() => {
    const el = audioElRef.current;
    if (!el || !audioUrlRef.current) return;
    setAudioError(null);
    if (!el.paused) {
      el.pause();
      el.currentTime = 0;
      setAudioPreviewPlaying(false);
      return;
    }
    el.volume = configRef.current.audioVolume;
    el.currentTime = 0;
    void el
      .play()
      .then(() => {
        setAudioPreviewPlaying(true);
      })
      .catch(() => {
        setAudioError('Não foi possível reproduzir este arquivo de áudio.');
      });
  }, []);

  const stopShow = useCallback(() => {
    setManualOverride({ mode: 'none' });
    activePhaseRef.current = 'idle';
    setPhase('idle');
    setSecondsRemaining(null);
    stopViradaAudio();
    dmxUsbEngine.setViradaShowOverride({ active: false });
  }, [stopViradaAudio]);

  const startTest15s = useCallback(() => {
    setAudioError(null);
    stopViradaAudio();
    // Prime audio playback permission inside the user click gesture
    const el = audioElRef.current;
    if (el && audioUrlRef.current) {
      el.volume = configRef.current.audioVolume;
      const p = el.play();
      if (p) {
        void p
          .then(() => {
            el.pause();
            el.currentTime = 0;
          })
          .catch(() => {
            // non-fatal
          });
      }
    }
    const endEpochMs = Date.now() + 15_000;
    triggeredCelebrationKeyRef.current = null;
    setManualOverride({ mode: 'countdown', endEpochMs });
  }, [stopViradaAudio]);

  const startCelebrationNow = useCallback(() => {
    setAudioError(null);
    const now = Date.now();
    triggeredCelebrationKeyRef.current = `manual:${now}`;
    setManualOverride({ mode: 'celebration', startedAtEpochMs: now });
    activePhaseRef.current = 'celebration';
    setPhase('celebration');
    setSecondsRemaining(0);
    if (dmxEnabled && !dmxBlackout) {
      dmxUsbEngine.setViradaShowOverride({ active: true, phase: 'celebration', startedAtEpochMs: now });
    }
    playViradaAudio();
  }, [dmxEnabled, dmxBlackout, playViradaAudio]);

  // Stop active show immediately if operator engages DMX Blackout
  useEffect(() => {
    if (dmxBlackout && (activePhaseRef.current !== 'idle' || manualOverride.mode !== 'none')) {
      stopShow();
    }
  }, [dmxBlackout, manualOverride.mode, stopShow]);

  // Main synchronization ticker (monitors manual test, projector countdown, and target clock)
  useEffect(() => {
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
        const remMs = manualOverride.endEpochMs - now;
        if (remMs <= 0) {
          const startedAt = manualOverride.endEpochMs;
          triggeredCelebrationKeyRef.current = `test:${startedAt}`;
          setManualOverride({ mode: 'celebration', startedAtEpochMs: startedAt });
          activePhaseRef.current = 'celebration';
          setPhase('celebration');
          setSecondsRemaining(0);
          if (dmxEnabled && !dmxBlackout) {
            dmxUsbEngine.setViradaShowOverride({
              active: true,
              phase: 'celebration',
              startedAtEpochMs: startedAt,
            });
          }
          playViradaAudio();
          return;
        }
        const remSec = Math.ceil(remMs / 1000);
        setSecondsRemaining(remSec);
        if (remMs <= 10_000) {
          if (activePhaseRef.current !== 'countdown') {
            activePhaseRef.current = 'countdown';
            setPhase('countdown');
            if (dmxEnabled && !dmxBlackout) {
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

      if (!configRef.current.enabled || !dmxEnabled || dmxBlackout) {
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
          dmxUsbEngine.setViradaShowOverride({
            active: true,
            phase: 'celebration',
            startedAtEpochMs: activeEndMs,
          });
          playViradaAudio();
        }
        return;
      }

      if (remMs > 0 && remMs <= 10_000) {
        setSecondsRemaining(Math.ceil(remMs / 1000));
        if (activePhaseRef.current !== 'countdown') {
          activePhaseRef.current = 'countdown';
          setPhase('countdown');
          dmxUsbEngine.setViradaShowOverride({
            active: true,
            phase: 'countdown',
            endEpochMs: activeEndMs,
          });
        }
      } else {
        setSecondsRemaining(remMs > 0 && configRef.current.useTargetTime ? Math.ceil(remMs / 1000) : null);
        if (activePhaseRef.current !== 'idle') {
          activePhaseRef.current = 'idle';
          setPhase('idle');
          dmxUsbEngine.setViradaShowOverride({ active: false });
        }
      }
    };

    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [
    manualOverride,
    dmxEnabled,
    dmxBlackout,
    liveState.countdown.active,
    liveState.countdown.running,
    liveState.countdown.targetTimestamp,
    playViradaAudio,
  ]);

  return {
    config,
    phase,
    secondsRemaining,
    audioReady,
    audioPreviewPlaying,
    audioError,
    testRunning: manualOverride.mode !== 'none',
    updateConfig,
    selectAudioFile,
    clearAudioFile,
    togglePreviewAudio,
    startTest15s,
    startCelebrationNow,
    stopShow,
  };
}
