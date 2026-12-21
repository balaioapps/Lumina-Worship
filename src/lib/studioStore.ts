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

function sanitizeArt(raw: unknown): StudioArt | null {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.format !== 'string' || !VALID_STUDIO_FORMATS.has(raw.format)) return null;
  if (!isObject(raw.background) || !Array.isArray(raw.layers)) return null;
  return cloneDeep(raw as unknown as StudioArt);
}

function sanitizePlaylist(raw: unknown): StudioPlaylist | null {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.format !== 'string' || !VALID_STUDIO_FORMATS.has(raw.format)) return null;
  if (!Array.isArray(raw.items)) return null;
  return cloneDeep(raw as unknown as StudioPlaylist);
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
