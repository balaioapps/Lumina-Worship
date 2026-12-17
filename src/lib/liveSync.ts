import { DEFAULT_NOTICES } from '../data/defaultNotices';
import { DEFAULT_SONGS } from '../data/defaultSongs';
import type { LiveOutputState, NoticeItem, ServiceItem, Song } from '../types/worship';

export const SYNC_CHANNEL_NAME = 'lumina-live-sync';
export const LIVE_STATE_STORAGE_KEY = 'lumina_live_state_v1';
export const SONGS_STORAGE_KEY = 'lumina_songs_v1';
export const NOTICES_STORAGE_KEY = 'lumina_notices_v1';
export const SERVICE_STORAGE_KEY = 'lumina_service_order_v1';

export function createInitialLiveState(songs: Song[] = DEFAULT_SONGS): LiveOutputState {
  const firstSong = songs[0];
  const firstSlide = firstSong?.slides[0];
  const secondSlide = firstSong?.slides[1] ?? null;

  return {
    revision: 1,
    content:
      firstSong && firstSlide
        ? {
            kind: 'song',
            songId: firstSong.id,
            songTitle: firstSong.title,
            artist: firstSong.artist,
            slideIndex: 0,
            totalSlides: firstSong.slides.length,
            slide: firstSlide,
            nextSlide: secondSlide,
          }
        : { kind: 'idle' },
    blackout: false,
    clearText: false,
    logoMode: false,
    lowerThird: {
      active: false,
      title: 'Dízimos e Ofertas',
      body: 'Chave PIX (CNPJ): 00.000.000/0001-00',
      category: 'oferta',
    },
    countdown: {
      active: false,
      running: false,
      headline: 'O CULTO COMEÇA EM BREVE',
      subtext: 'Prepare o seu coração para adorar',
      durationSeconds: 300,
      remainingSeconds: 300,
      targetTimestamp: null,
    },
    stageAlert: null,
    settings: {
      themeId: 'esmeralda-sagrada',
      customMediaId: null,
      motionSpeed: 1.0,
      scrimOpacity: 0.32,
      fontScale: 1.0,
      transition: 'cinematic',
      typographyStyle: 'editorial',
      churchName: 'Lumina Worship',
      churchSubtitle: 'BEM-VINDOS',
    },
  };
}

export function loadSongs(): Song[] {
  try {
    const raw = localStorage.getItem(SONGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SONGS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SONGS;
  } catch {
    return DEFAULT_SONGS;
  }
}

export function saveSongs(songs: Song[]) {
  try {
    localStorage.setItem(SONGS_STORAGE_KEY, JSON.stringify(songs));
  } catch {
    // ignore storage quota errors
  }
}

export function loadNotices(): NoticeItem[] {
  try {
    const raw = localStorage.getItem(NOTICES_STORAGE_KEY);
    if (!raw) return DEFAULT_NOTICES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_NOTICES;
  } catch {
    return DEFAULT_NOTICES;
  }
}

export function saveNotices(notices: NoticeItem[]) {
  try {
    localStorage.setItem(NOTICES_STORAGE_KEY, JSON.stringify(notices));
  } catch {
    // ignore
  }
}

export function loadServiceOrder(songs: Song[]): ServiceItem[] {
  try {
    const raw = localStorage.getItem(SERVICE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fall through
  }

  return songs.slice(0, 3).map((song) => ({
    id: `svc-${song.id}`,
    type: 'song',
    refId: song.id,
    label: song.title,
    subtitle: song.artist,
  }));
}

export function saveServiceOrder(items: ServiceItem[]) {
  try {
    localStorage.setItem(SERVICE_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function loadLiveState(fallbackSongs: Song[] = DEFAULT_SONGS): LiveOutputState {
  try {
    const raw = localStorage.getItem(LIVE_STATE_STORAGE_KEY);
    if (!raw) return createInitialLiveState(fallbackSongs);
    const parsed = JSON.parse(raw) as LiveOutputState;
    if (parsed && parsed.content && parsed.settings) {
      const defaults = createInitialLiveState(fallbackSongs);
      return {
        ...defaults,
        ...parsed,
        settings: {
          ...defaults.settings,
          ...parsed.settings,
        },
      };
    }
  } catch {
    // ignore
  }
  return createInitialLiveState(fallbackSongs);
}

export type SyncMessage =
  | { type: 'STATE_UPDATE'; payload: LiveOutputState }
  | { type: 'REQUEST_STATE' }
  | { type: 'PING_SCREEN'; screen: 'projector' | 'stage' };

export function broadcastLiveState(state: LiveOutputState, channel?: BroadcastChannel | null) {
  try {
    localStorage.setItem(LIVE_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota
  }

  if (channel) {
    try {
      const msg: SyncMessage = { type: 'STATE_UPDATE', payload: state };
      channel.postMessage(msg);
    } catch {
      // channel closed
    }
  }
}
