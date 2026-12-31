import { DEFAULT_BIBLE_THEME_ID } from '../data/themes';
import { createDefaultDmxConfig } from '../data/defaultDmx';
import {
  clampTransitionSeconds,
  DEFAULT_CHASE_TRANSITION_SECONDS,
  normalizeAutoCycle,
  resolveChaseTiming,
} from './dmxTiming';
import { DEFAULT_NOTICES } from '../data/defaultNotices';
import { DEFAULT_SONGS, LEGACY_DEFAULT_SONG_IDS } from '../data/defaultSongs';
import {
  hasChordsInRawText,
  parseRawLyricsToSlides,
  sanitizeProjectionSlideText,
  stripTablaturesFromRawLyrics,
} from './typographyEngine';
import type {
  DmxLightingConfig,
  EmetOutline,
  InstagramConfig,
  LiveOutputState,
  NoticeItem,
  PixOfferConfig,
  RecentHistoryItem,
  ServiceItem,
  Song,
  SongSlide,
  StageBroadcastPayload,
  WorshipService,
} from '../types/worship';

export const SYNC_CHANNEL_NAME = 'lumina-live-sync';
export const LIVE_STATE_STORAGE_KEY = 'lumina_live_state_v1';
export const STAGE_PAYLOAD_STORAGE_KEY = 'lumina_stage_payload_v1';
export const SONGS_STORAGE_KEY = 'lumina_songs_v1';
const LEGACY_SONGS_CLEANED_KEY = 'lumina_cleared_default_songs_v1';
export const NOTICES_STORAGE_KEY = 'lumina_notices_v1';
export const SERVICE_STORAGE_KEY = 'lumina_service_order_v1';
export const SERVICES_STORAGE_KEY = 'lumina_services_v2';
export const PIX_CONFIG_STORAGE_KEY = 'lumina_pix_config_v1';
export const INSTAGRAM_CONFIG_STORAGE_KEY = 'lumina_instagram_config_v1';
export const RECENT_HISTORY_STORAGE_KEY = 'lumina_recent_history_v1';
export const EMET_OUTLINES_STORAGE_KEY = 'lumina_emet_outlines_v1';
export const DMX_CONFIG_STORAGE_KEY = 'lumina_dmx_config_v1';

export const DEFAULT_PIX_CONFIG: PixOfferConfig = {
  headline: 'Dízimos e Ofertas',
  subtitle: 'Aponte a câmera do celular para contribuir via PIX',
  pixKey: '00.000.000/0001-00',
  merchantName: 'IGREJA LUMINA WORSHIP',
  merchantCity: 'SAO PAULO',
  bankInfo: 'Banco do Brasil · Ag 0001 · CC 12345-6',
  verseText: '“Cada um contribua segundo propôs no seu coração.” — 2 Coríntios 9:7',
  themeId: 'esmeralda-dourado',
  customBgMediaId: null,
  bgOverlayOpacity: 0.55,
};

export const DEFAULT_INSTAGRAM_CONFIG: InstagramConfig = {
  handle: '',
  headline: 'Siga a nossa Igreja',
  subtitle: 'Aponte a câmera do celular e acompanhe nosso perfil no Instagram',
  ctaText: 'Agenda da semana · Fotos · Avisos · Transmissões',
  themeId: 'insta-vibrante',
  customBgMediaId: null,
  bgOverlayOpacity: 0.52,
};

function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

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
            musicalKey: firstSong.musicalKey,
            originalKey: firstSong.originalKey ?? firstSong.musicalKey,
            transposeSemitones: firstSong.transposeSemitones ?? 0,
            preferFlats: firstSong.preferFlats ?? false,
            bpm: firstSong.bpm,
            slideIndex: 0,
            totalSlides: firstSong.slides.length,
            slide: firstSlide,
            prevSlide: null,
            nextSlide: secondSlide,
            allSlides: firstSong.slides,
          }
        : { kind: 'idle' },
    blackout: false,
    clearText: false,
    logoMode: false,
    liveCamera: {
      active: false,
      mode: 'fullscreen',
      source: 'remote',
      fit: 'cover',
      mirror: false,
      sessionId: 0,
    },
    lowerThird: {
      active: false,
      title: 'Dízimos e Ofertas',
      body: 'Chave PIX (CNPJ): 00.000.000/0001-00',
      category: 'oferta',
      expiresAt: null,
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
    preacherTimer: {
      active: false,
      running: false,
      durationSeconds: 2400, // 40 min
      remainingSeconds: 2400,
      targetTimestamp: null,
      warningThresholdSeconds: 300, // 5 min amber warning
      allowOvertime: true,
    },
    stageAlert: null,
    stageSettings: {
      fontScale: 1.0,
      musiciansFontScale: 1.0,
      musiciansLayout: 'auto',
      showClock: true,
      showNextSlide: true,
      showPreacherTimer: true,
      showChords: true,
      theme: 'obsidian',
    },
    settings: {
      themeId: 'gloria-royal',
      customMediaId: null,
      bibleThemeId: DEFAULT_BIBLE_THEME_ID,
      bibleCustomMediaId: null,
      motionSpeed: 1.0,
      smokeIntensity: 0.55,
      smokeSpeed: 0.85,
      scrimOpacity: 0.32,
      fontScale: 1.0,
      verticalPosition: 'center',
      textShadowStrength: 0.6,
      autoSplitLongVerses: true,
      transition: 'cinematic',
      typographyStyle: 'editorial',
      churchName: 'Lumina Worship',
      churchSubtitle: 'BEM-VINDOS',
      churchLogoId: null,
      showChurchNameWithLogo: true,
      logoWatermark: false,
    },
  };
}

function normalizeMatchText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeLoadedSong(song: Song): Song {
  if (!song || !Array.isArray(song.slides)) return song;
  const cleanedSource = song.sourceLyrics
    ? stripTablaturesFromRawLyrics(song.sourceLyrics).trim() || undefined
    : undefined;

  // Check if any slide text contains chord/tab leakage that needs repair
  const hasDirtySlide = song.slides.some(
    (sl) => sanitizeProjectionSlideText(sl.text) !== sl.text
  );

  if (!hasDirtySlide && cleanedSource === song.sourceLyrics) {
    return song;
  }

  // If canonical sourceLyrics exists and slides had chord/tab leakage, re-parse cleanly to preserve chord alignment too
  if (hasDirtySlide && cleanedSource) {
    const rebuilt = parseRawLyricsToSlides(cleanedSource, {
      stripChords: true,
      density: song.slideDensity,
    });
    if (rebuilt.length > 0) {
      return {
        ...song,
        sourceLyrics: cleanedSource,
        slides: rebuilt,
      };
    }
  }

  const sanitizedSlides: SongSlide[] = song.slides
    .map((sl) => ({
      ...sl,
      text: sanitizeProjectionSlideText(sl.text),
    }))
    .filter((sl, _idx, arr) => Boolean(sl.text) || arr.length === 1);

  const resolvedChordSheet =
    song.chordSheet ||
    (cleanedSource && hasChordsInRawText(cleanedSource) ? cleanedSource : undefined);

  return {
    ...song,
    sourceLyrics: cleanedSource,
    chordSheet: resolvedChordSheet,
    slides: sanitizedSlides.length > 0 ? sanitizedSlides : song.slides,
  };
}

export function loadSongs(): Song[] {
  try {
    const raw = localStorage.getItem(SONGS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(LEGACY_SONGS_CLEANED_KEY, '1');
      return [];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    // One-time cleanup: remove old pre-loaded sample songs while keeping any user-created/downloaded songs
    const alreadyCleaned = localStorage.getItem(LEGACY_SONGS_CLEANED_KEY) === '1';
    const baseList = alreadyCleaned
      ? (parsed as Song[])
      : (parsed as Song[]).filter(
          (song: Song) => !song || !LEGACY_DEFAULT_SONG_IDS.has(song.id)
        );
    const repaired = baseList.map(sanitizeLoadedSong);

    if (!alreadyCleaned) {
      try {
        localStorage.setItem(SONGS_STORAGE_KEY, JSON.stringify(repaired));
        localStorage.setItem(LEGACY_SONGS_CLEANED_KEY, '1');
      } catch {
        // ignore storage quota errors; keep repaired songs in memory
      }
    }

    return repaired;
  } catch {
    return [];
  }
}

export function saveSongs(songs: Song[]) {
  try {
    localStorage.setItem(SONGS_STORAGE_KEY, JSON.stringify(songs));
  } catch {
    // ignore storage quota errors
  }
}

function sanitizeNoticeItem(raw: unknown, index: number): NoticeItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<NoticeItem>;
  const category =
    item.category === 'geral' ||
    item.category === 'estacionamento' ||
    item.category === 'oferta' ||
    item.category === 'agenda'
      ? item.category
      : 'geral';
  const id =
    typeof item.id === 'string' && item.id.trim().length > 0
      ? item.id.trim()
      : `notice-${index}-${Date.now().toString(36)}`;
  return {
    id,
    title: typeof item.title === 'string' ? item.title : 'Aviso',
    body: typeof item.body === 'string' ? item.body : '',
    category,
    updatedAt:
      typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt)
        ? item.updatedAt
        : Date.now(),
  };
}

export function loadNotices(): NoticeItem[] {
  try {
    const raw = localStorage.getItem(NOTICES_STORAGE_KEY);
    if (!raw) return DEFAULT_NOTICES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_NOTICES;
    return parsed
      .map((item, idx) => sanitizeNoticeItem(item, idx))
      .filter((item): item is NoticeItem => item !== null);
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
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item: ServiceItem) =>
            !(item?.type === 'song' && LEGACY_DEFAULT_SONG_IDS.has(item.refId))
        );
      }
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

export function loadServices(songs: Song[]): WorshipService[] {
  try {
    const raw = localStorage.getItem(SERVICES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return (parsed as WorshipService[]).map((svc) => ({
          ...svc,
          items: Array.isArray(svc.items)
            ? svc.items.filter(
                (item) =>
                  !(item?.type === 'song' && LEGACY_DEFAULT_SONG_IDS.has(item.refId))
              )
            : [],
        }));
      }
    }
  } catch {
    // migrate below
  }

  // Seamless migration from legacy single service order
  const legacyItems = loadServiceOrder(songs);
  const initial: WorshipService = {
    id: `service-${Date.now().toString(36)}`,
    name: 'Culto de Celebração',
    date: todayIsoDate(),
    notes: '',
    items: legacyItems,
    updatedAt: Date.now(),
  };
  saveServices([initial]);
  return [initial];
}

export function saveServices(services: WorshipService[]) {
  try {
    localStorage.setItem(SERVICES_STORAGE_KEY, JSON.stringify(services));
  } catch {
    // ignore
  }
}

export function loadPixConfig(): PixOfferConfig {
  try {
    const raw = localStorage.getItem(PIX_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_PIX_CONFIG;
    const parsed = JSON.parse(raw) as Partial<PixOfferConfig>;
    return { ...DEFAULT_PIX_CONFIG, ...parsed };
  } catch {
    return DEFAULT_PIX_CONFIG;
  }
}

export function savePixConfig(config: PixOfferConfig) {
  try {
    localStorage.setItem(PIX_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export function loadInstagramConfig(): InstagramConfig {
  try {
    const raw = localStorage.getItem(INSTAGRAM_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_INSTAGRAM_CONFIG;
    const parsed = JSON.parse(raw) as Partial<InstagramConfig>;
    return { ...DEFAULT_INSTAGRAM_CONFIG, ...parsed };
  } catch {
    return DEFAULT_INSTAGRAM_CONFIG;
  }
}

export function saveInstagramConfig(config: InstagramConfig) {
  try {
    localStorage.setItem(INSTAGRAM_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export function loadRecentHistory(): RecentHistoryItem[] {
  try {
    const raw = localStorage.getItem(RECENT_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RecentHistoryItem[]) : [];
  } catch {
    return [];
  }
}

export function saveRecentHistory(items: RecentHistoryItem[]) {
  try {
    localStorage.setItem(RECENT_HISTORY_STORAGE_KEY, JSON.stringify(items.slice(0, 12)));
  } catch {
    // ignore
  }
}

export function loadEmetOutlines(): EmetOutline[] {
  try {
    const raw = localStorage.getItem(EMET_OUTLINES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as EmetOutline[]) : [];
  } catch {
    return [];
  }
}

export function saveEmetOutlines(outlines: EmetOutline[]) {
  try {
    localStorage.setItem(EMET_OUTLINES_STORAGE_KEY, JSON.stringify(outlines));
  } catch {
    // ignore
  }
}

const LEGACY_GENERIC_DMX_IDS = new Set([
  'zone-front',
  'zone-back',
  'zone-pulpit',
  'zone-wall',
]);

export function loadDmxConfig(): DmxLightingConfig {
  const defaults = createDefaultDmxConfig();
  try {
    const raw = localStorage.getItem(DMX_CONFIG_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<DmxLightingConfig>;
    const parsedZones = Array.isArray(parsed.zones) ? parsed.zones : [];
    const hasOnlyLegacyGenericZones =
      parsedZones.length === LEGACY_GENERIC_DMX_IDS.size &&
      parsedZones.every((z) => z && LEGACY_GENERIC_DMX_IDS.has(z.id));
    const hasCustomScenes =
      Array.isArray(parsed.scenes) && parsed.scenes.some((sc) => sc && sc.builtin === false);

    if (hasOnlyLegacyGenericZones && !hasCustomScenes) {
      return {
        ...defaults,
        driverMode:
          parsed.driverMode === 'enttec-pro' ? 'enttec-pro' : defaults.driverMode,
        syncWithBlackout: Boolean(parsed.syncWithBlackout ?? defaults.syncWithBlackout),
        midiEnabled: Boolean(parsed.midiEnabled ?? defaults.midiEnabled),
        midiMappings:
          parsed.midiMappings && typeof parsed.midiMappings === 'object'
            ? parsed.midiMappings
            : defaults.midiMappings,
      };
    }

    const rawChases =
      Array.isArray(parsed.chases) && parsed.chases.length > 0 ? parsed.chases : defaults.chases;
    const existingChaseIds = new Set(rawChases.map((c) => c?.id).filter(Boolean));
    const mergedChases = [
      ...rawChases,
      ...defaults.chases.filter((c) => !existingChaseIds.has(c.id)),
    ];

    const normalizedActiveChaseId =
      typeof parsed.activeChaseId === 'string' &&
      mergedChases.some((c) => c && c.id === parsed.activeChaseId)
        ? parsed.activeChaseId
        : null;

    const effectiveZones = parsedZones.length > 0 ? parsedZones : defaults.zones;
    const rawScenes =
      Array.isArray(parsed.scenes) && parsed.scenes.length > 0 ? parsed.scenes : defaults.scenes;
    const existingSceneIds = new Set(rawScenes.map((s) => s?.id).filter(Boolean));
    const newBuiltinSceneIds = new Set(['scene-azul-branco', 'scene-so-altar-branco']);
    const missingBuiltinScenes = defaults.scenes
      .filter((s) => newBuiltinSceneIds.has(s.id) && !existingSceneIds.has(s.id))
      .map((s) => {
        const mappedZones = Object.fromEntries(
          effectiveZones.map((z) => {
            if (s.zones[z.id]) return [z.id, { ...s.zones[z.id] }];
            const isAltar =
              z.stageZone?.toUpperCase() === 'ALTAR' ||
              (z.group?.trim().toLowerCase() ?? '').includes('altar');
            const fallbackSample = isAltar
              ? s.zones['127'] ?? Object.values(s.zones)[0]
              : s.zones['131'] ?? Object.values(s.zones)[4] ?? Object.values(s.zones)[0];
            return [z.id, { ...fallbackSample }];
          })
        );
        return { ...s, zones: mappedZones };
      });

    return {
      ...defaults,
      ...parsed,
      formatVersion: parsed.formatVersion || defaults.formatVersion,
      universe: typeof parsed.universe === 'number' && parsed.universe >= 1 ? parsed.universe : 1,
      rgbCalibration: {
        ...defaults.rgbCalibration,
        ...(parsed.rgbCalibration ?? {}),
      },
      groupCalibrations:
        parsed.groupCalibrations && typeof parsed.groupCalibrations === 'object'
          ? parsed.groupCalibrations
          : defaults.groupCalibrations,
      customColorPads:
        Array.isArray(parsed.customColorPads) && parsed.customColorPads.length > 0
          ? parsed.customColorPads
          : defaults.customColorPads,
      zones: effectiveZones,
      scenes: [...rawScenes, ...missingBuiltinScenes],
      chaseTransitionSeconds:
        typeof parsed.chaseTransitionSeconds === 'number'
          ? clampTransitionSeconds(parsed.chaseTransitionSeconds)
          : DEFAULT_CHASE_TRANSITION_SECONDS,
      chasePaused: Boolean(parsed.chasePaused),
      autoCycle: normalizeAutoCycle(parsed.autoCycle),
      flashButtons:
        Array.isArray(parsed.flashButtons) && parsed.flashButtons.length > 0
          ? parsed.flashButtons
          : defaults.flashButtons,
      chases: mergedChases.map((c) => {
        const timing = resolveChaseTiming(c);
        return {
          ...c,
          speedBpm: timing.speedBpm,
          cycleSeconds: timing.cycleSeconds,
          holdSeconds: timing.holdSeconds,
          minBrightness: timing.minBrightness,
          maxBrightness: timing.maxBrightness,
          direction: timing.direction,
          active: c.id === normalizedActiveChaseId,
        };
      }),
      activeChaseId: normalizedActiveChaseId,
      liveValues:
        parsed.liveValues && typeof parsed.liveValues === 'object'
          ? parsed.liveValues
          : defaults.liveValues,
    };
  } catch {
    return defaults;
  }
}

export function saveDmxConfig(config: DmxLightingConfig) {
  try {
    localStorage.setItem(DMX_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export interface ChurchBackupPayload {
  format: 'lumina-worship-backup';
  version: 3;
  exportedAt: string;
  songs: Song[];
  services: WorshipService[];
  notices: NoticeItem[];
  pixConfig: PixOfferConfig;
}

export function exportChurchBackupJson(data: {
  songs: Song[];
  services: WorshipService[];
  notices: NoticeItem[];
  pixConfig: PixOfferConfig;
}) {
  const payload: ChurchBackupPayload = {
    format: 'lumina-worship-backup',
    version: 3,
    exportedAt: new Date().toISOString(),
    ...data,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lumina-backup-igreja-${todayIsoDate()}.json`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseChurchBackupJson(rawText: string): ChurchBackupPayload | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<ChurchBackupPayload>;
    if (parsed && parsed.format === 'lumina-worship-backup' && Array.isArray(parsed.songs)) {
      return {
        format: 'lumina-worship-backup',
        version: 3,
        exportedAt: parsed.exportedAt || new Date().toISOString(),
        songs: parsed.songs,
        services: Array.isArray(parsed.services) ? parsed.services : [],
        notices: Array.isArray(parsed.notices)
          ? parsed.notices
              .map((item, idx) => sanitizeNoticeItem(item, idx))
              .filter((item): item is NoticeItem => item !== null)
          : [],
        pixConfig: parsed.pixConfig ? { ...DEFAULT_PIX_CONFIG, ...parsed.pixConfig } : DEFAULT_PIX_CONFIG,
      };
    }
  } catch {
    // invalid json
  }
  return null;
}

export function loadLiveState(fallbackSongs: Song[] = DEFAULT_SONGS): LiveOutputState {
  try {
    const raw = localStorage.getItem(LIVE_STATE_STORAGE_KEY);
    if (!raw) return createInitialLiveState(fallbackSongs);
    const parsed = JSON.parse(raw) as LiveOutputState;
    if (parsed && parsed.content && parsed.settings) {
      const defaults = createInitialLiveState(fallbackSongs);
      const rawContent =
        parsed.content.kind === 'song' && LEGACY_DEFAULT_SONG_IDS.has(parsed.content.songId)
          ? { kind: 'idle' as const }
          : parsed.content;
      const safeContent =
        rawContent.kind === 'song'
          ? {
              ...rawContent,
              slide: {
                ...rawContent.slide,
                text: sanitizeProjectionSlideText(rawContent.slide.text),
              },
              prevSlide: rawContent.prevSlide
                ? {
                    ...rawContent.prevSlide,
                    text: sanitizeProjectionSlideText(rawContent.prevSlide.text),
                  }
                : null,
              nextSlide: rawContent.nextSlide
                ? {
                    ...rawContent.nextSlide,
                    text: sanitizeProjectionSlideText(rawContent.nextSlide.text),
                  }
                : null,
              allSlides: Array.isArray(rawContent.allSlides)
                ? rawContent.allSlides.map((sl) => ({
                    ...sl,
                    text: sanitizeProjectionSlideText(sl.text),
                  }))
                : undefined,
            }
          : rawContent;
      return {
        ...defaults,
        ...parsed,
        content: safeContent,
        countdown: {
          ...defaults.countdown,
          ...(parsed.countdown ?? {}),
        },
        preacherTimer: {
          ...defaults.preacherTimer,
          ...(parsed.preacherTimer ?? {}),
        },
        lowerThird: {
          ...defaults.lowerThird,
          ...(parsed.lowerThird ?? {}),
        },
        stageSettings: {
          ...defaults.stageSettings,
          ...(parsed.stageSettings ?? {}),
          musiciansFontScale:
            typeof parsed.stageSettings?.musiciansFontScale === 'number' &&
            Number.isFinite(parsed.stageSettings.musiciansFontScale)
              ? Math.max(0.65, Math.min(1.6, parsed.stageSettings.musiciansFontScale))
              : defaults.stageSettings.musiciansFontScale,
          musiciansLayout:
            parsed.stageSettings?.musiciansLayout === 'auto' ||
            parsed.stageSettings?.musiciansLayout === '1col' ||
            parsed.stageSettings?.musiciansLayout === '2col' ||
            parsed.stageSettings?.musiciansLayout === '3col'
              ? parsed.stageSettings.musiciansLayout
              : defaults.stageSettings.musiciansLayout,
        },
        liveCamera: {
          ...(defaults.liveCamera!),
          ...(parsed.liveCamera ?? {}),
        },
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
  | { type: 'STAGE_PAYLOAD'; payload: StageBroadcastPayload }
  | {
      type: 'STAGE_TRANSPOSE';
      payload: { songId: string; semitones: number; preferFlats?: boolean };
    }
  | {
      type: 'STAGE_AUTO_LISTEN';
      payload: { enabled?: boolean; toggle?: boolean };
    }
  | {
      type: 'STAGE_VERSE_ACTION';
      payload: {
        action: 'preview' | 'project' | 'dismiss';
        verse?: {
          id?: string;
          bookId: number;
          chapter: number;
          startVerse: number;
          endVerse?: number;
          translation: string;
          sourceTranslation?: string;
          text?: string;
        };
      };
    }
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

export function broadcastStagePayload(payload: StageBroadcastPayload, channel?: BroadcastChannel | null) {
  try {
    localStorage.setItem(STAGE_PAYLOAD_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota
  }

  if (channel) {
    try {
      const msg: SyncMessage = { type: 'STAGE_PAYLOAD', payload };
      channel.postMessage(msg);
    } catch {
      // channel closed
    }
  }
}

export function loadStagePayload(): StageBroadcastPayload | null {
  try {
    const raw = localStorage.getItem(STAGE_PAYLOAD_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StageBroadcastPayload;
    if (parsed && parsed.liveState && parsed.liveState.content) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}
