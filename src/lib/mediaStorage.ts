import type { CustomMediaBg, MediaFitMode, PresentationMediaItem } from '../types/worship';

const DB_NAME = 'lumina-worship-media';
const STORE_NAME = 'backgrounds';
const META_KEY = 'lumina_custom_media_meta_v1';
const PRESENTATION_META_KEY = 'lumina_presentation_media_v1';

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function loadCustomMediaMeta(): CustomMediaBg[] {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCustomMediaMeta(list: CustomMediaBg[]) {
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

  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(file, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  const existing = loadCustomMediaMeta();
  saveCustomMediaMeta([meta, ...existing]);
  return meta;
}

export async function loadCustomMediaObjectUrl(id: string): Promise<string | null> {
  try {
    const db = await openMediaDb();
    const blob = await new Promise<Blob | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result as Blob | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!blob) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function deleteCustomMediaFile(id: string): Promise<CustomMediaBg[]> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // continue removing metadata
  }
  const updated = loadCustomMediaMeta().filter((item) => item.id !== id);
  saveCustomMediaMeta(updated);
  return updated;
}

// ============================================================================
// Presentation Media Gallery (Full-screen images, flyers & announcement videos)
// ============================================================================

export function loadPresentationMediaMeta(): PresentationMediaItem[] {
  try {
    const raw = localStorage.getItem(PRESENTATION_META_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function savePresentationMediaMeta(list: PresentationMediaItem[]) {
  try {
    localStorage.setItem(PRESENTATION_META_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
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

  const db = await openMediaDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(file, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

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
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // continue removing metadata
  }
  const updated = loadPresentationMediaMeta().filter((item) => item.id !== id);
  savePresentationMediaMeta(updated);
  return updated;
}
