/**
 * Persistent per-art visual version history stored in IndexedDB (100% offline/local).
 * Separate from ephemeral in-memory Undo/Redo so users can restore checkpoints across reloads.
 */

import { getStudioArtDimensions } from './studioFormats';
import type { StudioArt } from '../types/studio';

export type ArtVersionOrigin = 'manual' | 'export' | 'resize' | 'restore-backup';

export interface StudioArtVersionEntry {
  id: string;
  artId: string;
  label: string;
  origin: ArtVersionOrigin;
  createdAt: number;
  thumbnailDataUrl: string | null;
  artSnapshot: StudioArt;
}

const DB_NAME = 'lumina_studio_versions_v1';
const DB_VERSION = 1;
const STORE_NAME = 'versions';
const MAX_VERSIONS_PER_ART = 20;

let dbPromise: Promise<IDBDatabase> | null = null;

function openVersionsDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Armazenamento local (IndexedDB) indisponível neste navegador.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('by_art', 'artId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Falha ao abrir histórico de versões.'));
    };
  });
  return dbPromise;
}

function cloneArt(art: StudioArt): StudioArt {
  return JSON.parse(JSON.stringify(art)) as StudioArt;
}

/**
 * Generates a lightweight visual thumbnail from a DOM stage element if available.
 * Never throws: falls back to null if capture fails.
 */
export function captureStageSnapshotMeta(art: StudioArt): string | null {
  let canvas: HTMLCanvasElement | null = null;
  try {
    const dims = getStudioArtDimensions(art);
    const w = 120;
    const h = Math.max(40, Math.min(240, Math.round(w / Math.max(0.25, dims.ratio))));
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Background representation
    const bg = art.background;
    if (bg.kind === 'gradient' && bg.gradientColors && bg.gradientColors.length >= 2) {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, bg.gradientColors[0]);
      grad.addColorStop(1, bg.gradientColors[1]);
      ctx.fillStyle = grad;
    } else if (bg.kind === 'mesh' && bg.meshColors && bg.meshColors.length >= 2) {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, bg.meshColors[0]);
      grad.addColorStop(1, bg.meshColors[bg.meshColors.length - 1]);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = bg.solidColor || '#0f172a';
    }
    ctx.fillRect(0, 0, w, h);

    // Subtle representation of visible layers so checkpoints are visually distinct even offline
    const sorted = [...art.layers].filter((l) => l.visible).sort((a, b) => a.zIndex - b.zIndex);
    for (const ly of sorted) {
      const lx = (ly.x / 100) * w;
      const lyY = (ly.y / 100) * h;
      const lw = (ly.width / 100) * w;
      const lh = (ly.height / 100) * h;
      ctx.save();
      ctx.globalAlpha = Math.max(0.12, Math.min(1, ly.opacity));
      if (ly.kind === 'text' || ly.kind === 'badge') {
        ctx.fillStyle = ly.style.color || '#ffffff';
        const barH = Math.max(3, Math.min(lh * 0.55, 10));
        const lines = Math.max(1, Math.min(3, (ly.text ?? '').split('\n').length));
        const gap = 3;
        const totalH = lines * barH + (lines - 1) * gap;
        const startY = lyY + (lh - totalH) / 2;
        for (let i = 0; i < lines; i++) {
          const lineW = i === lines - 1 && lines > 1 ? lw * 0.65 : lw * 0.9;
          const xStart =
            ly.style.textAlign === 'left'
              ? lx
              : ly.style.textAlign === 'right'
                ? lx + lw - lineW
                : lx + (lw - lineW) / 2;
          ctx.fillRect(xStart, startY + i * (barH + gap), lineW, barH);
        }
      } else if (ly.kind === 'shape') {
        ctx.fillStyle = ly.style.bgColor || ly.style.color || '#3b82f6';
        ctx.fillRect(lx, lyY, lw, lh);
      } else if (ly.kind === 'image' || ly.kind === 'video') {
        ctx.fillStyle = 'rgba(148,163,184,0.38)';
        ctx.fillRect(lx, lyY, lw, lh);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1;
        ctx.strokeRect(lx, lyY, lw, lh);
      }
      ctx.restore();
    }

    return canvas.toDataURL('image/jpeg', 0.62);
  } catch {
    return null;
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}

export async function listArtVersions(artId: string): Promise<StudioArtVersionEntry[]> {
  const db = await openVersionsDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const idx = store.index('by_art');
    const req = idx.getAll(artId);
    req.onsuccess = () => {
      const list = (req.result as StudioArtVersionEntry[]) ?? [];
      list.sort((a, b) => b.createdAt - a.createdAt);
      resolve(list);
    };
    req.onerror = () => reject(req.error ?? new Error('Erro ao ler versões.'));
  });
}

async function deleteRawVersion(db: IDBDatabase, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Erro ao remover versão.'));
  });
}

export async function saveArtVersion(
  art: StudioArt,
  options: {
    label?: string;
    origin?: ArtVersionOrigin;
    thumbnailDataUrl?: string | null;
  } = {}
): Promise<StudioArtVersionEntry> {
  const db = await openVersionsDb();
  const origin: ArtVersionOrigin = options.origin ?? 'manual';
  const defaultLabels: Record<ArtVersionOrigin, string> = {
    manual: 'Versão salva',
    export: 'Antes de exportar',
    resize: 'Antes de redimensionar',
    'restore-backup': 'Cópia de segurança',
  };
  const now = Date.now();
  const entry: StudioArtVersionEntry = {
    id: `ver-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    artId: art.id,
    label: options.label?.trim() || defaultLabels[origin],
    origin,
    createdAt: now,
    thumbnailDataUrl: options.thumbnailDataUrl ?? captureStageSnapshotMeta(art),
    artSnapshot: cloneArt(art),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(entry);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Erro ao salvar versão.'));
  });

  // Prune to MAX_VERSIONS_PER_ART (prefer removing oldest automatic entries first)
  try {
    const all = await listArtVersions(art.id);
    if (all.length > MAX_VERSIONS_PER_ART) {
      const overflow = all.length - MAX_VERSIONS_PER_ART;
      const candidates = [
        ...all.filter((v) => v.origin !== 'manual').reverse(),
        ...all.filter((v) => v.origin === 'manual').reverse(),
      ];
      for (let i = 0; i < overflow && i < candidates.length; i++) {
        await deleteRawVersion(db, candidates[i].id);
      }
    }
  } catch {
    // ignore prune error
  }

  return entry;
}

export async function renameArtVersion(
  versionId: string,
  nextLabel: string
): Promise<void> {
  const clean = nextLabel.trim();
  if (!clean) return;
  const db = await openVersionsDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(versionId);
    getReq.onsuccess = () => {
      const item = getReq.result as StudioArtVersionEntry | undefined;
      if (item) {
        store.put({ ...item, label: clean });
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Erro ao renomear versão.'));
  });
}

export async function deleteArtVersion(versionId: string): Promise<void> {
  const db = await openVersionsDb();
  await deleteRawVersion(db, versionId);
}

/**
 * Safely saves the current art state as a backup checkpoint before restoring a selected version.
 */
export async function restoreArtVersionWithSafetyBackup(
  currentArt: StudioArt,
  targetVersion: StudioArtVersionEntry
): Promise<StudioArt> {
  try {
    await saveArtVersion(currentArt, {
      origin: 'restore-backup',
      label: 'Antes de restaurar',
    });
  } catch {
    // still allow restoring even if backup checkpoint couldn't write
  }
  const restored = cloneArt(targetVersion.artSnapshot);
  return {
    ...restored,
    id: currentArt.id,
    updatedAt: Date.now(),
  };
}
