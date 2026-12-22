import type {
  CustomMediaBg,
  MediaFitMode,
  PresentationMediaItem,
  SermonDeck,
} from '../types/worship';

const DB_NAME = 'lumina-worship-media';
const STORE_NAME = 'backgrounds';
const META_KEY = 'lumina_custom_media_meta_v1';
const PRESENTATION_META_KEY = 'lumina_presentation_media_v1';
const SERMON_DECKS_META_KEY = 'lumina_sermon_decks_v1';

let dbPromise: Promise<IDBDatabase> | null = null;
let customMediaMetaCache: CustomMediaBg[] | null = null;
let presentationMediaMetaCache: PresentationMediaItem[] | null = null;
let sermonDecksMetaCache: SermonDeck[] | null = null;
let mediaKindIndexCache: Map<string, 'image' | 'video'> | null = null;
const mediaBlobChangeListeners = new Set<(id: string) => void>();

function notifyMediaBlobChanged(id: string) {
  for (const listener of mediaBlobChangeListeners) {
    try {
      listener(id);
    } catch {
      // ignore listener errors
    }
  }
}

export function onMediaBlobChanged(listener: (id: string) => void): () => void {
  mediaBlobChangeListeners.add(listener);
  return () => {
    mediaBlobChangeListeners.delete(listener);
  };
}

function invalidateMediaKindIndex() {
  mediaKindIndexCache = null;
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === META_KEY || event.key === null) {
      customMediaMetaCache = null;
      invalidateMediaKindIndex();
    }
    if (event.key === PRESENTATION_META_KEY || event.key === null) {
      presentationMediaMetaCache = null;
      invalidateMediaKindIndex();
    }
    if (event.key === SERMON_DECKS_META_KEY || event.key === null) {
      sermonDecksMetaCache = null;
    }
  });
}

function openMediaDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  const pending = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        try {
          db.close();
        } catch {
          // ignore
        }
        if (dbPromise === pending) dbPromise = null;
      };
      db.onclose = () => {
        if (dbPromise === pending) dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      if (dbPromise === pending) dbPromise = null;
      reject(req.error);
    };
    req.onblocked = () => {
      if (dbPromise === pending) dbPromise = null;
    };
  });
  dbPromise = pending;
  return pending;
}

export async function saveMediaBlob(id: string, blob: Blob): Promise<void> {
  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  notifyMediaBlobChanged(id);
}

export async function deleteMediaBlob(id: string): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore cleanup failures
  } finally {
    notifyMediaBlobChanged(id);
  }
}

export function loadCustomMediaMeta(): CustomMediaBg[] {
  if (customMediaMetaCache) return customMediaMetaCache;
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) {
      customMediaMetaCache = [];
      return customMediaMetaCache;
    }
    const parsed = JSON.parse(raw);
    customMediaMetaCache = Array.isArray(parsed) ? parsed : [];
    return customMediaMetaCache;
  } catch {
    return [];
  }
}

export function saveCustomMediaMeta(list: CustomMediaBg[]) {
  customMediaMetaCache = list;
  invalidateMediaKindIndex();
  try {
    localStorage.setItem(META_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

export async function saveCustomMediaFile(file: File): Promise<CustomMediaBg> {
  const kind: 'image' | 'video' = file.type.startsWith('video/') ? 'video' : 'image';
  const id = `media-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const meta: CustomMediaBg = {
    id,
    name: file.name.replace(/\.[^.]+$/, ''),
    kind,
    mimeType: file.type || (kind === 'video' ? 'video/mp4' : 'image/jpeg'),
    createdAt: Date.now(),
  };

  await saveMediaBlob(id, file);

  const existing = loadCustomMediaMeta();
  saveCustomMediaMeta([meta, ...existing]);
  return meta;
}

export async function loadCustomMediaObjectUrl(id: string): Promise<string | null> {
  try {
    const blob = await loadMediaBlob(id);
    if (!blob) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function loadMediaBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openMediaDb();
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => reject(req.error);
    });
    return blob ?? null;
  } catch {
    return null;
  }
}

export async function listMediaBlobSizes(ids: string[]): Promise<Record<string, number>> {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  const sizes: Record<string, number> = {};
  if (uniqueIds.length === 0) return sizes;
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      for (const id of uniqueIds) {
        const req = store.get(id);
        req.onsuccess = () => {
          const blob = req.result as Blob | undefined;
          sizes[id] = blob ? blob.size : 0;
        };
        req.onerror = () => {
          sizes[id] = 0;
        };
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // ignore read failures
  }
  return sizes;
}

export async function deleteCustomMediaFile(id: string): Promise<CustomMediaBg[]> {
  await deleteMediaBlob(id);
  const updated = loadCustomMediaMeta().filter((item) => item.id !== id);
  saveCustomMediaMeta(updated);
  return updated;
}

// ============================================================================
// Presentation Media Gallery (Full-screen images, flyers & announcement videos)
// ============================================================================

export function loadPresentationMediaMeta(): PresentationMediaItem[] {
  if (presentationMediaMetaCache) return presentationMediaMetaCache;
  try {
    const raw = localStorage.getItem(PRESENTATION_META_KEY);
    if (!raw) {
      presentationMediaMetaCache = [];
      return presentationMediaMetaCache;
    }
    const parsed = JSON.parse(raw);
    presentationMediaMetaCache = Array.isArray(parsed) ? parsed : [];
    return presentationMediaMetaCache;
  } catch {
    return [];
  }
}

export function savePresentationMediaMeta(list: PresentationMediaItem[]) {
  presentationMediaMetaCache = list;
  invalidateMediaKindIndex();
  try {
    localStorage.setItem(PRESENTATION_META_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

export function getCachedMediaKindById(id: string): 'image' | 'video' | null {
  if (!mediaKindIndexCache) {
    const map = new Map<string, 'image' | 'video'>();
    for (const item of loadCustomMediaMeta()) {
      map.set(item.id, item.kind);
    }
    for (const item of loadPresentationMediaMeta()) {
      if (!map.has(item.id)) map.set(item.id, item.kind);
    }
    mediaKindIndexCache = map;
  }
  return mediaKindIndexCache.get(id) ?? null;
}

export async function savePresentationMediaFile(file: File): Promise<PresentationMediaItem> {
  const kind: 'image' | 'video' = file.type.startsWith('video/') ? 'video' : 'image';
  const id = `pres-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const meta: PresentationMediaItem = {
    id,
    name: file.name.replace(/\.[^.]+$/, ''),
    kind,
    mimeType: file.type || (kind === 'video' ? 'video/mp4' : 'image/jpeg'),
    fit: 'contain',
    includeInCarousel: kind === 'image',
    createdAt: Date.now(),
  };

  await saveMediaBlob(id, file);

  const existing = loadPresentationMediaMeta();
  savePresentationMediaMeta([meta, ...existing]);
  return meta;
}

export function updatePresentationMediaMeta(
  id: string,
  patch: Partial<{ name: string; fit: MediaFitMode; includeInCarousel: boolean }>
): PresentationMediaItem[] {
  const updated = loadPresentationMediaMeta().map((item) =>
    item.id === id ? { ...item, ...patch } : item
  );
  savePresentationMediaMeta(updated);
  return updated;
}

export async function deletePresentationMediaFile(id: string): Promise<PresentationMediaItem[]> {
  await deleteMediaBlob(id);
  const updated = loadPresentationMediaMeta().filter((item) => item.id !== id);
  savePresentationMediaMeta(updated);
  return updated;
}

// ============================================================================
// Church Logo Image (Standby Screen + Optional Discreet Watermark)
// ============================================================================

export async function saveChurchLogoFile(file: File, previousLogoId?: string | null): Promise<string> {
  const id = `logo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  await saveMediaBlob(id, file);
  if (previousLogoId) {
    await deleteMediaBlob(previousLogoId);
  }
  return id;
}

export async function deleteChurchLogoFile(logoId: string): Promise<void> {
  await deleteMediaBlob(logoId);
}

// ============================================================================
// Sermon Slide Decks (Imported PDFs & Multi-Image Preacher Decks)
// ============================================================================

export function loadSermonDecks(): SermonDeck[] {
  if (sermonDecksMetaCache) return sermonDecksMetaCache;
  try {
    const raw = localStorage.getItem(SERMON_DECKS_META_KEY);
    if (!raw) {
      sermonDecksMetaCache = [];
      return sermonDecksMetaCache;
    }
    const parsed = JSON.parse(raw);
    sermonDecksMetaCache = Array.isArray(parsed) ? (parsed as SermonDeck[]) : [];
    return sermonDecksMetaCache;
  } catch {
    return [];
  }
}

export function saveSermonDecks(decks: SermonDeck[]) {
  sermonDecksMetaCache = decks;
  try {
    localStorage.setItem(SERMON_DECKS_META_KEY, JSON.stringify(decks));
  } catch {
    // ignore quota errors
  }
}

export function addSermonDeck(deck: SermonDeck): SermonDeck[] {
  const updated = [deck, ...loadSermonDecks().filter((d) => d.id !== deck.id)];
  saveSermonDecks(updated);
  return updated;
}

export function updateSermonDeckMeta(
  deckId: string,
  patch: Partial<{ name: string; fit: MediaFitMode }>
): SermonDeck[] {
  const updated = loadSermonDecks().map((deck) =>
    deck.id === deckId ? { ...deck, ...patch } : deck
  );
  saveSermonDecks(updated);
  return updated;
}

export function reorderSermonDeckSlides(
  deckId: string,
  fromIndex: number,
  toIndex: number
): SermonDeck[] {
  if (fromIndex === toIndex) return loadSermonDecks();
  const updated = loadSermonDecks().map((deck) => {
    if (deck.id !== deckId) return deck;
    if (
      fromIndex < 0 ||
      fromIndex >= deck.slides.length ||
      toIndex < 0 ||
      toIndex >= deck.slides.length
    ) {
      return deck;
    }
    const copy = [...deck.slides];
    const [moved] = copy.splice(fromIndex, 1);
    copy.splice(toIndex, 0, moved);
    return { ...deck, slides: copy };
  });
  saveSermonDecks(updated);
  return updated;
}

export async function deleteSermonDeck(deckId: string): Promise<SermonDeck[]> {
  const all = loadSermonDecks();
  const target = all.find((d) => d.id === deckId);
  if (target) {
    await Promise.all(target.slides.map((sl) => deleteMediaBlob(sl.mediaId)));
  }
  const updated = all.filter((d) => d.id !== deckId);
  saveSermonDecks(updated);
  return updated;
}
