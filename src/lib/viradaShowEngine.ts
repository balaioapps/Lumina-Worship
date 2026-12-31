import type { StudioLayer } from '../types/studio';
import type { ViradaShowConfig } from '../types/worship';
import { deleteMediaBlob, loadMediaBlob, saveMediaBlob } from './mediaStorage';

const VIRADA_CONFIG_STORAGE_KEY = 'lumina_virada_show_v1';

export const DEFAULT_VIRADA_SHOW_CONFIG: ViradaShowConfig = {
  enabled: true,
  lightShowEnabled: true,
  audioEnabled: true,
  audioTrackId: null,
  audioFileName: null,
  audioDurationSec: null,
  audioVolume: 0.92,
  celebrationDurationSec: 60,
  syncLightsWithAudio: true,
};

let cachedConfig: ViradaShowConfig | null = null;
const configListeners = new Set<(cfg: ViradaShowConfig) => void>();

function normalizeViradaConfig(raw: Partial<ViradaShowConfig> | null | undefined): ViradaShowConfig {
  return {
    enabled: raw?.enabled ?? DEFAULT_VIRADA_SHOW_CONFIG.enabled,
    lightShowEnabled: raw?.lightShowEnabled ?? DEFAULT_VIRADA_SHOW_CONFIG.lightShowEnabled,
    audioEnabled: raw?.audioEnabled ?? DEFAULT_VIRADA_SHOW_CONFIG.audioEnabled,
    audioTrackId: typeof raw?.audioTrackId === 'string' && raw.audioTrackId ? raw.audioTrackId : null,
    audioFileName:
      typeof raw?.audioFileName === 'string' && raw.audioFileName ? raw.audioFileName : null,
    audioDurationSec:
      typeof raw?.audioDurationSec === 'number' && Number.isFinite(raw.audioDurationSec)
        ? raw.audioDurationSec
        : null,
    audioVolume:
      typeof raw?.audioVolume === 'number' && Number.isFinite(raw.audioVolume)
        ? Math.max(0, Math.min(1, raw.audioVolume))
        : DEFAULT_VIRADA_SHOW_CONFIG.audioVolume,
    celebrationDurationSec:
      typeof raw?.celebrationDurationSec === 'number' && Number.isFinite(raw.celebrationDurationSec)
        ? Math.max(10, Math.min(600, Math.round(raw.celebrationDurationSec)))
        : DEFAULT_VIRADA_SHOW_CONFIG.celebrationDurationSec,
    syncLightsWithAudio:
      raw?.syncLightsWithAudio ?? DEFAULT_VIRADA_SHOW_CONFIG.syncLightsWithAudio,
  };
}

export function loadViradaConfig(): ViradaShowConfig {
  if (cachedConfig) return cachedConfig;
  try {
    const raw = localStorage.getItem(VIRADA_CONFIG_STORAGE_KEY);
    if (raw) {
      cachedConfig = normalizeViradaConfig(JSON.parse(raw) as Partial<ViradaShowConfig>);
      return cachedConfig;
    }
  } catch {
    // ignore storage errors
  }
  cachedConfig = { ...DEFAULT_VIRADA_SHOW_CONFIG };
  return cachedConfig;
}

export function saveViradaConfig(next: ViradaShowConfig): ViradaShowConfig {
  const normalized = normalizeViradaConfig(next);
  cachedConfig = normalized;
  try {
    localStorage.setItem(VIRADA_CONFIG_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore quota errors
  }
  for (const listener of configListeners) {
    try {
      listener(normalized);
    } catch {
      // ignore listener errors
    }
  }
  return normalized;
}

export function updateViradaConfig(
  updater: Partial<ViradaShowConfig> | ((prev: ViradaShowConfig) => ViradaShowConfig)
): ViradaShowConfig {
  const prev = loadViradaConfig();
  const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
  return saveViradaConfig(next);
}

export function subscribeViradaConfig(listener: (cfg: ViradaShowConfig) => void): () => void {
  configListeners.add(listener);
  listener(loadViradaConfig());
  return () => {
    configListeners.delete(listener);
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === VIRADA_CONFIG_STORAGE_KEY || event.key === null) {
      cachedConfig = null;
      const fresh = loadViradaConfig();
      for (const listener of configListeners) {
        try {
          listener(fresh);
        } catch {
          // ignore
        }
      }
    }
  });
}

async function readAudioDurationSec(file: Blob): Promise<number | null> {
  if (typeof document === 'undefined') return null;
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    const cleanup = () => {
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.src = '';
      URL.revokeObjectURL(url);
    };
    const timer = window.setTimeout(() => {
      cleanup();
      resolve(null);
    }, 5000);
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? Math.round(audio.duration) : null;
      cleanup();
      resolve(dur);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      resolve(null);
    };
    audio.src = url;
  });
}

export async function saveViradaAudioFile(file: File): Promise<ViradaShowConfig> {
  const prev = loadViradaConfig();
  const trackId = `virada-audio-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  await saveMediaBlob(trackId, file);
  const durationSec = await readAudioDurationSec(file);
  if (prev.audioTrackId && prev.audioTrackId !== trackId) {
    void deleteMediaBlob(prev.audioTrackId);
  }
  return updateViradaConfig({
    enabled: true,
    audioEnabled: true,
    audioTrackId: trackId,
    audioFileName: file.name.replace(/\.[^.]+$/, ''),
    audioDurationSec: durationSec,
  });
}

export async function removeViradaAudioFile(): Promise<ViradaShowConfig> {
  const prev = loadViradaConfig();
  if (prev.audioTrackId) {
    await deleteMediaBlob(prev.audioTrackId);
  }
  viradaAudioEngine.stop();
  return updateViradaConfig({
    audioTrackId: null,
    audioFileName: null,
    audioDurationSec: null,
  });
}

export function formatAudioDuration(seconds: number | null | undefined): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
    return '';
  }
  const s = Math.round(seconds);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

/**
 * Computes the next epoch ms target for an HH:MM clock time (like '00:00' for New Year's Eve).
 * Uses a 60s grace window after the target so the countdown stays at 00:00 briefly at midnight.
 */
export function computeClockTargetTimestamp(hhmm: string, nowMs = Date.now()): number | null {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  const now = new Date(nowMs);
  const target = new Date(now);
  target.setHours(h, m, 0, 0);
  if (target.getTime() < nowMs - 60_000) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime();
}

export function computeStudioCountdownRemainingMs(
  layer: StudioLayer,
  startedAt: number,
  nowMs = Date.now()
): number {
  if (layer.countdownMode === 'target-time' && layer.countdownTargetTime) {
    const targetMs = computeClockTargetTimestamp(layer.countdownTargetTime, nowMs);
    if (targetMs !== null) {
      return Math.max(0, targetMs - nowMs);
    }
  }
  const durMs = Math.max(0, (layer.countdownDurationSec ?? 300) * 1000);
  const elapsedMs = Math.max(0, nowMs - startedAt);
  return Math.max(0, durMs - elapsedMs);
}

// ============================================================================
// Persistent Virada Audio Playback Engine (handles autoplay unlock & playback)
// ============================================================================

export interface ViradaAudioStatus {
  playing: boolean;
  trackId: string | null;
  isPreview: boolean;
  currentTimeSec: number;
  durationSec: number;
  error: string | null;
}

class ViradaAudioEngine {
  private audioEl: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private unlocked = false;
  private status: ViradaAudioStatus = {
    playing: false,
    trackId: null,
    isPreview: false,
    currentTimeSec: 0,
    durationSec: 0,
    error: null,
  };
  private listeners = new Set<(s: ViradaAudioStatus) => void>();
  private endedCallback: (() => void) | null = null;
  private progressTimer: number | null = null;
  private playRequestSeq = 0;

  private ensureAudioEl(): HTMLAudioElement | null {
    if (typeof document === 'undefined') return null;
    if (!this.audioEl) {
      const el = document.createElement('audio');
      el.preload = 'auto';
      el.onended = () => {
        const cb = this.endedCallback;
        this.endedCallback = null;
        this.clearProgressTimer();
        this.setStatus({
          playing: false,
          currentTimeSec: 0,
          isPreview: false,
        });
        cb?.();
      };
      el.onerror = () => {
        this.clearProgressTimer();
        this.setStatus({
          playing: false,
          isPreview: false,
          error: 'Não foi possível reproduzir o arquivo de áudio selecionado.',
        });
      };
      this.audioEl = el;
    }
    return this.audioEl;
  }

  private setStatus(patch: Partial<ViradaAudioStatus>) {
    this.status = { ...this.status, ...patch };
    for (const listener of this.listeners) {
      try {
        listener(this.status);
      } catch {
        // ignore listener errors
      }
    }
  }

  private clearProgressTimer() {
    if (this.progressTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
  }

  private startProgressTimer() {
    this.clearProgressTimer();
    if (typeof window === 'undefined') return;
    this.progressTimer = window.setInterval(() => {
      if (!this.audioEl || this.audioEl.paused) return;
      this.setStatus({
        currentTimeSec: this.audioEl.currentTime || 0,
        durationSec: Number.isFinite(this.audioEl.duration) ? this.audioEl.duration : this.status.durationSec,
      });
    }, 250);
  }

  private revokeCurrentUrl() {
    if (this.activeObjectUrl) {
      URL.revokeObjectURL(this.activeObjectUrl);
      this.activeObjectUrl = null;
    }
  }

  getStatus(): ViradaAudioStatus {
    return this.status;
  }

  subscribeStatus(listener: (s: ViradaAudioStatus) => void): () => void {
    this.listeners.add(listener);
    listener(this.status);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Call inside any user click/tap gesture (e.g. starting countdown or enabling Virada mode)
   * so scheduled midnight playback is never blocked by browser autoplay restrictions.
   */
  unlock() {
    const el = this.ensureAudioEl();
    if (!el || this.unlocked || this.status.playing) return;
    try {
      const prevVolume = el.volume;
      const prevSrc = el.src;
      // 1-sample silent WAV data URI to cleanly unlock HTMLAudioElement inside gesture
      el.volume = 0;
      el.src =
        'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
      const p = el.play();
      if (p) {
        void p
          .then(() => {
            el.pause();
            if (!this.status.playing) {
              el.src = prevSrc;
              el.volume = prevVolume;
            }
            this.unlocked = true;
          })
          .catch(() => {
            if (!this.status.playing) {
              el.src = prevSrc;
              el.volume = prevVolume;
            }
          });
      }
    } catch {
      // ignore unlock errors
    }
  }

  setVolume(volume: number) {
    const clamped = Math.max(0, Math.min(1, volume));
    if (this.audioEl) {
      this.audioEl.volume = clamped;
    }
  }

  async playTrack(
    trackId: string,
    volume: number,
    options?: { isPreview?: boolean; onEnded?: () => void }
  ): Promise<boolean> {
    const reqId = ++this.playRequestSeq;
    const el = this.ensureAudioEl();
    if (!el) return false;

    this.stop(true);
    const blob = await loadMediaBlob(trackId);
    if (reqId !== this.playRequestSeq) return false;
    if (!blob) {
      this.setStatus({
        playing: false,
        trackId,
        isPreview: false,
        error: 'Arquivo de música não encontrado no armazenamento local. Selecione novamente.',
      });
      return false;
    }

    const url = URL.createObjectURL(blob);
    this.activeObjectUrl = url;
    this.endedCallback = options?.onEnded ?? null;
    el.src = url;
    el.currentTime = 0;
    el.volume = Math.max(0, Math.min(1, volume));

    try {
      await el.play();
      if (reqId !== this.playRequestSeq) {
        el.pause();
        return false;
      }
      this.unlocked = true;
      this.setStatus({
        playing: true,
        trackId,
        isPreview: Boolean(options?.isPreview),
        currentTimeSec: 0,
        durationSec: Number.isFinite(el.duration) ? el.duration : 0,
        error: null,
      });
      this.startProgressTimer();
      return true;
    } catch {
      this.revokeCurrentUrl();
      this.setStatus({
        playing: false,
        trackId,
        isPreview: false,
        error:
          'O navegador bloqueou o áudio automático. Clique em "Testar Música" ou "Iniciar" antes da virada para liberar o som.',
      });
      return false;
    }
  }

  stop(keepSeq = false) {
    if (!keepSeq) {
      this.playRequestSeq++;
    }
    this.endedCallback = null;
    this.clearProgressTimer();
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
        this.audioEl.removeAttribute('src');
        this.audioEl.load();
      } catch {
        // ignore
      }
    }
    this.revokeCurrentUrl();
    this.setStatus({
      playing: false,
      trackId: null,
      isPreview: false,
      currentTimeSec: 0,
      durationSec: 0,
      error: null,
    });
  }
}

export const viradaAudioEngine = new ViradaAudioEngine();
