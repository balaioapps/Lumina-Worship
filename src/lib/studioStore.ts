import type {
  StudioArt,
  StudioArtRecord,
  StudioCatalogState,
  StudioPlaylist,
  StudioPlaylistRecord,
} from '../types/studio';

export const STUDIO_STORAGE_KEY = 'lumina_media_studio_v1';

export const EMPTY_STUDIO_CATALOG: StudioCatalogState = {
  arts: [],
  playlists: [],
};

function cloneDeep<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function stableComparableArt(art: StudioArt): string {
  const { updatedAt: _u, createdAt: _c, ...rest } = art;
  return JSON.stringify(rest);
}

function stableComparablePlaylist(playlist: StudioPlaylist): string {
  const { updatedAt: _u, createdAt: _c, ...rest } = playlist;
  return JSON.stringify(rest);
}

export function hasUnpublishedArtChanges(record: StudioArtRecord): boolean {
  if (!record.published) return false;
  return stableComparableArt(record.draft) !== stableComparableArt(record.published);
}

export function hasUnpublishedPlaylistChanges(record: StudioPlaylistRecord): boolean {
  if (!record.published) return false;
  return stableComparablePlaylist(record.draft) !== stableComparablePlaylist(record.published);
}

export function publishArtRecord(record: StudioArtRecord): StudioArtRecord {
  const now = Date.now();
  const snapshot = cloneDeep({ ...record.draft, updatedAt: now });
  return {
    ...record,
    draft: cloneDeep(snapshot),
    published: snapshot,
    publishedAt: now,
    updatedAt: now,
  };
}

export function unpublishArtRecord(record: StudioArtRecord): StudioArtRecord {
  return {
    ...record,
    published: null,
    publishedAt: null,
    updatedAt: Date.now(),
  };
}

export function discardArtDraft(record: StudioArtRecord): StudioArtRecord {
  if (!record.published) return record;
  return {
    ...record,
    draft: cloneDeep(record.published),
    updatedAt: Date.now(),
  };
}

export function publishPlaylistRecord(record: StudioPlaylistRecord): StudioPlaylistRecord {
  const now = Date.now();
  const snapshot = cloneDeep({ ...record.draft, updatedAt: now });
  return {
    ...record,
    draft: cloneDeep(snapshot),
    published: snapshot,
    publishedAt: now,
    updatedAt: now,
  };
}

export function unpublishPlaylistRecord(record: StudioPlaylistRecord): StudioPlaylistRecord {
  return {
    ...record,
    published: null,
    publishedAt: null,
    updatedAt: Date.now(),
  };
}

export function discardPlaylistDraft(record: StudioPlaylistRecord): StudioPlaylistRecord {
  if (!record.published) return record;
  return {
    ...record,
    draft: cloneDeep(record.published),
    updatedAt: Date.now(),
  };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

const VALID_STUDIO_FORMATS = new Set(['16:9', '9:16', '1:1', '4:5']);
const VALID_LAYER_KINDS = new Set([
  'text',
  'badge',
  'shape',
  'graphic',
  'image',
  'video',
  'pix-qr',
  'instagram-qr',
  'countdown',
  'agenda',
  'logo',
  'ticker',
  'effect',
]);
const VALID_BG_KINDS = new Set(['theme', 'gradient', 'mesh', 'pattern', 'solid', 'media']);
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const UNSAFE_URI_SCHEME_RE = /^\s*(?:javascript|vbscript|data:text\/html|data:application\/xhtml)/i;
const MAX_LAYERS_PER_PAGE = 250;
const MAX_PAGES_PER_ART = 40;

function stripDangerousKeys<T>(value: T, depth = 0): T {
  if (depth > 16 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item, depth + 1)) as unknown as T;
  }
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (DANGEROUS_KEYS.has(k)) continue;
    clean[k] = stripDangerousKeys(v, depth + 1);
  }
  return clean as T;
}

function sanitizeMediaId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || UNSAFE_URI_SCHEME_RE.test(trimmed)) return null;
  return trimmed;
}

function clampFinite(raw: unknown, fallback: number, min: number, max: number): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeBackground(raw: unknown): StudioArt['background'] | null {
  if (!isObject(raw)) return null;
  const bg = stripDangerousKeys(raw);
  const kind =
    typeof bg.kind === 'string' && VALID_BG_KINDS.has(bg.kind)
      ? (bg.kind as StudioArt['background']['kind'])
      : 'gradient';
  const rawGradColors = Array.isArray(bg.gradientColors)
    ? bg.gradientColors.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
    : [];
  const gradientColors: [string, string, string?] = [
    rawGradColors[0] ?? '#050b18',
    rawGradColors[1] ?? '#173e82',
    rawGradColors[2],
  ];
  const gradientStyle =
    bg.gradientStyle === 'radial' || bg.gradientStyle === 'conic' ? bg.gradientStyle : 'linear';

  return {
    ...(bg as unknown as StudioArt['background']),
    kind,
    themeId: typeof bg.themeId === 'string' && bg.themeId.trim() ? bg.themeId : 'cmg-cruz-azul-celestial',
    solidColor: typeof bg.solidColor === 'string' && bg.solidColor.trim() ? bg.solidColor : '#09090b',
    gradientColors,
    gradientAngle: clampFinite(bg.gradientAngle, 135, -360, 720),
    gradientStyle,
    gradientAnimated: Boolean(bg.gradientAnimated),
    mediaId: sanitizeMediaId(bg.mediaId),
    scrimOpacity: clampFinite(bg.scrimOpacity, 0, 0, 0.95),
    blurPx: clampFinite(bg.blurPx, 0, 0, 48),
    motionSpeed: clampFinite(bg.motionSpeed, 1, 0.2, 3),
  };
}

function sanitizeLayer(raw: unknown, idx: number): StudioArt['layers'][number] | null {
  if (!isObject(raw)) return null;
  if (typeof raw.kind !== 'string' || !VALID_LAYER_KINDS.has(raw.kind)) return null;
  const clean = stripDangerousKeys(raw);
  const rawAnim = isObject(clean.anim) ? clean.anim : {};
  const rawStyle = isObject(clean.style) ? clean.style : {};
  const id =
    typeof clean.id === 'string' && clean.id.trim()
      ? clean.id.trim()
      : `layer-${idx}-${Math.random().toString(36).slice(2, 6)}`;

  return {
    ...(clean as unknown as StudioArt['layers'][number]),
    id,
    name: typeof clean.name === 'string' && clean.name.trim() ? clean.name : `Camada ${idx + 1}`,
    kind: clean.kind as StudioArt['layers'][number]['kind'],
    x: clampFinite(clean.x, 10, -250, 350),
    y: clampFinite(clean.y, 10, -250, 350),
    width: clampFinite(clean.width, 40, 0.5, 400),
    height: clampFinite(clean.height, 20, 0.5, 400),
    rotation: clampFinite(clean.rotation, 0, -3600, 3600),
    opacity: clampFinite(clean.opacity, 1, 0, 1),
    zIndex: clampFinite(clean.zIndex, idx + 1, -1000, 10000),
    visible: clean.visible !== false,
    locked: Boolean(clean.locked),
    mediaId: clean.mediaId !== undefined ? sanitizeMediaId(clean.mediaId) : undefined,
    imageOriginalMediaId:
      clean.imageOriginalMediaId !== undefined ? sanitizeMediaId(clean.imageOriginalMediaId) : undefined,
    tickerCastShadow:
      clean.tickerCastShadow !== undefined
        ? clampFinite(clean.tickerCastShadow, 0.65, 0, 1)
        : undefined,
    badgeSpinSpeedSec:
      clean.badgeSpinSpeedSec !== undefined
        ? clampFinite(clean.badgeSpinSpeedSec, 18, 4, 90)
        : undefined,
    style: rawStyle as StudioArt['layers'][number]['style'],
    anim: {
      entrance: (typeof rawAnim.entrance === 'string' ? rawAnim.entrance : 'none') as StudioArt['layers'][number]['anim']['entrance'],
      entranceDelayMs: clampFinite(rawAnim.entranceDelayMs, 0, 0, 30000),
      entranceDurationMs: clampFinite(rawAnim.entranceDurationMs, 600, 50, 15000),
      entranceEasing:
        rawAnim.entranceEasing === 'elastic' ||
        rawAnim.entranceEasing === 'snappy' ||
        rawAnim.entranceEasing === 'linear'
          ? rawAnim.entranceEasing
          : 'smooth',
      loop: (typeof rawAnim.loop === 'string' ? rawAnim.loop : 'none') as StudioArt['layers'][number]['anim']['loop'],
      loopDurationSec: clampFinite(rawAnim.loopDurationSec, 4, 0.5, 60),
    },
  };
}

function sanitizeArt(raw: unknown): StudioArt | null {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.format !== 'string' || !VALID_STUDIO_FORMATS.has(raw.format)) return null;
  if (!isObject(raw.background) || !Array.isArray(raw.layers)) return null;

  const clean = stripDangerousKeys(cloneDeep(raw));
  const background = sanitizeBackground(clean.background);
  if (!background) return null;

  const rawLayers = Array.isArray(clean.layers) ? clean.layers : [];
  const layers = rawLayers
    .slice(0, MAX_LAYERS_PER_PAGE)
    .map((ly, idx) => sanitizeLayer(ly, idx))
    .filter((ly): ly is StudioArt['layers'][number] => Boolean(ly));

  let pages: StudioArt['pages'] | undefined;
  if (Array.isArray(clean.pages)) {
    const validPages: NonNullable<StudioArt['pages']> = [];
    for (let i = 0; i < Math.min(clean.pages.length, MAX_PAGES_PER_ART); i++) {
      const p = clean.pages[i];
      if (!isObject(p) || !Array.isArray(p.layers)) continue;
      const pBg = sanitizeBackground(p.background) ?? cloneDeep(background);
      const pLayers = p.layers
        .slice(0, MAX_LAYERS_PER_PAGE)
        .map((ly, idx) => sanitizeLayer(ly, idx))
        .filter((ly): ly is StudioArt['layers'][number] => Boolean(ly));
      validPages.push({
        id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : `page-${i + 1}`,
        name: typeof p.name === 'string' ? p.name : undefined,
        background: pBg,
        layers: pLayers,
      });
    }
    if (validPages.length > 0) pages = validPages;
  }

  const now = Date.now();
  return {
    ...(clean as unknown as StudioArt),
    id: raw.id.trim(),
    name: typeof clean.name === 'string' && clean.name.trim() ? clean.name : 'Arte sem título',
    format: clean.format as StudioArt['format'],
    accentColor:
      typeof clean.accentColor === 'string' && clean.accentColor.trim() ? clean.accentColor : '#60a5fa',
    background,
    layers,
    pages,
    defaultDurationSec: clampFinite(clean.defaultDurationSec, 10, 1, 600),
    createdAt: typeof clean.createdAt === 'number' && Number.isFinite(clean.createdAt) ? clean.createdAt : now,
    updatedAt: typeof clean.updatedAt === 'number' && Number.isFinite(clean.updatedAt) ? clean.updatedAt : now,
  };
}

function sanitizePlaylist(raw: unknown): StudioPlaylist | null {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.format !== 'string' || !VALID_STUDIO_FORMATS.has(raw.format)) return null;
  if (!Array.isArray(raw.items)) return null;
  const clean = stripDangerousKeys(cloneDeep(raw));
  return clean as unknown as StudioPlaylist;
}

export function sanitizeStudioCatalog(raw: unknown): StudioCatalogState {
  if (!isObject(raw)) return cloneDeep(EMPTY_STUDIO_CATALOG);

  const arts: StudioArtRecord[] = [];
  if (Array.isArray(raw.arts)) {
    for (const item of raw.arts) {
      if (!isObject(item)) continue;
      const draft = sanitizeArt(item.draft);
      if (!draft) continue;
      const published = item.published ? sanitizeArt(item.published) : null;
      arts.push({
        id: typeof item.id === 'string' && item.id.trim() ? item.id : draft.id,
        draft,
        published,
        publishedAt: typeof item.publishedAt === 'number' ? item.publishedAt : null,
        updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
      });
    }
  }

  const playlists: StudioPlaylistRecord[] = [];
  if (Array.isArray(raw.playlists)) {
    for (const item of raw.playlists) {
      if (!isObject(item)) continue;
      const draft = sanitizePlaylist(item.draft);
      if (!draft) continue;
      const published = item.published ? sanitizePlaylist(item.published) : null;
      playlists.push({
        id: typeof item.id === 'string' && item.id.trim() ? item.id : draft.id,
        draft,
        published,
        publishedAt: typeof item.publishedAt === 'number' ? item.publishedAt : null,
        updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
      });
    }
  }

  return { arts, playlists };
}

export function loadStudioCatalog(): StudioCatalogState {
  try {
    const raw = window.localStorage.getItem(STUDIO_STORAGE_KEY);
    if (!raw) return cloneDeep(EMPTY_STUDIO_CATALOG);
    return sanitizeStudioCatalog(JSON.parse(raw));
  } catch {
    return cloneDeep(EMPTY_STUDIO_CATALOG);
  }
}

export function saveStudioCatalog(catalog: StudioCatalogState): void {
  try {
    window.localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(catalog));
  } catch {
    // ignore storage quota errors
  }
}

export function mergeStudioCatalogs(
  base: StudioCatalogState,
  incoming: StudioCatalogState
): StudioCatalogState {
  const artMap = new Map<string, StudioArtRecord>();
  for (const r of base.arts) artMap.set(r.id, r);
  for (const r of incoming.arts) {
    const existing = artMap.get(r.id);
    if (!existing || r.updatedAt >= existing.updatedAt) {
      artMap.set(r.id, r);
    }
  }

  const playlistMap = new Map<string, StudioPlaylistRecord>();
  for (const p of base.playlists) playlistMap.set(p.id, p);
  for (const p of incoming.playlists) {
    const existing = playlistMap.get(p.id);
    if (!existing || p.updatedAt >= existing.updatedAt) {
      playlistMap.set(p.id, p);
    }
  }

  return {
    arts: Array.from(artMap.values()).sort((a, b) => b.updatedAt - a.updatedAt),
    playlists: Array.from(playlistMap.values()).sort((a, b) => b.updatedAt - a.updatedAt),
  };
}
