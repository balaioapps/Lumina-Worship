import { isStudioAssetId } from '../data/studioAssetPack';
import {
  loadCustomMediaMeta,
  loadMediaBlob,
  loadPresentationMediaMeta,
  saveMediaBlob,
  savePresentationMediaMeta,
} from './mediaStorage';
import { sanitizeStudioCatalog } from './studioStore';
import type { StudioArtRecord } from '../types/studio';

interface EmbeddedStudioMedia {
  id: string;
  name: string;
  kind: 'image' | 'video';
  mimeType: string;
  dataUrl: string;
}

export interface LuminaStudioProjectBundle {
  kind: 'lumina-studio-art';
  version: 1;
  exportedAt: number;
  record: StudioArtRecord;
  mediaBlobs?: EmbeddedStudioMedia[];
}

const MAX_EMBED_BYTES = 8 * 1024 * 1024;
const MAX_PROJECT_FILE_BYTES = 32 * 1024 * 1024;
const MAX_EMBEDDED_MEDIA_ITEMS = 40;

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Falha ao codificar imagem.'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('Erro de leitura.'));
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return await res.blob();
}

function collectReferencedMediaIds(record: StudioArtRecord): string[] {
  const ids = new Set<string>();
  const inspectArt = (art: StudioArtRecord['draft'] | null) => {
    if (!art) return;
    if (art.background.kind === 'media' && art.background.mediaId) {
      ids.add(art.background.mediaId);
    }
    for (const ly of art.layers) {
      if ((ly.kind === 'image' || ly.kind === 'video') && ly.mediaId) {
        ids.add(ly.mediaId);
      }
    }
    for (const page of art.pages ?? []) {
      if (page.background?.kind === 'media' && page.background.mediaId) {
        ids.add(page.background.mediaId);
      }
      for (const ly of page.layers) {
        if ((ly.kind === 'image' || ly.kind === 'video') && ly.mediaId) {
          ids.add(ly.mediaId);
        }
      }
    }
  };
  inspectArt(record.draft);
  inspectArt(record.published);
  return Array.from(ids).filter(
    (id) =>
      Boolean(id) &&
      !isStudioAssetId(id) &&
      !id.startsWith('/assets/') &&
      !id.startsWith('./assets/')
  );
}

function sanitizeFileSlug(name: string): string {
  const cleaned = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'arte-lumina';
}

export async function exportStudioProjectBundle(record: StudioArtRecord): Promise<void> {
  const referencedIds = collectReferencedMediaIds(record);
  const allMeta = new Map<string, { name: string; kind: 'image' | 'video'; mimeType: string }>();
  for (const item of loadPresentationMediaMeta()) {
    allMeta.set(item.id, { name: item.name, kind: item.kind, mimeType: item.mimeType });
  }
  for (const item of loadCustomMediaMeta()) {
    if (!allMeta.has(item.id)) {
      allMeta.set(item.id, { name: item.name, kind: item.kind, mimeType: item.mimeType });
    }
  }

  const mediaBlobs: EmbeddedStudioMedia[] = [];
  for (const id of referencedIds) {
    try {
      const blob = await loadMediaBlob(id);
      if (!blob || blob.size > MAX_EMBED_BYTES) continue;
      const meta = allMeta.get(id);
      const dataUrl = await blobToDataUrl(blob);
      mediaBlobs.push({
        id,
        name: meta?.name || 'Mídia importada',
        kind: meta?.kind ?? (blob.type.startsWith('video/') ? 'video' : 'image'),
        mimeType: meta?.mimeType || blob.type || 'image/png',
        dataUrl,
      });
    } catch {
      // Skip unreadable blobs silently
    }
  }

  const bundle: LuminaStudioProjectBundle = {
    kind: 'lumina-studio-art',
    version: 1,
    exportedAt: Date.now(),
    record,
    mediaBlobs: mediaBlobs.length > 0 ? mediaBlobs : undefined,
  };

  const jsonBlob = new Blob([JSON.stringify(bundle, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(jsonBlob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${sanitizeFileSlug(record.draft.name)}.lumina-art.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function importStudioProjectFile(
  file: File,
  existingIds: Set<string>
): Promise<{ record: StudioArtRecord; restoredMediaCount: number }> {
  if (file.size > MAX_PROJECT_FILE_BYTES) {
    throw new Error('Arquivo de projeto muito grande (limite de 32 MB).');
  }
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Arquivo inválido. Selecione um arquivo .lumina-art.json.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Conteúdo de projeto inválido.');
  }

  const obj = parsed as Partial<LuminaStudioProjectBundle> & {
    arts?: unknown[];
  };
  const candidateRecord =
    obj.kind === 'lumina-studio-art' && obj.record
      ? obj.record
      : Array.isArray(obj.arts) && obj.arts[0]
        ? obj.arts[0]
        : obj;

  const sanitizedCatalog = sanitizeStudioCatalog({ arts: [candidateRecord], playlists: [] });
  const record = sanitizedCatalog.arts[0];
  if (!record) {
    throw new Error('Nenhuma arte válida encontrada neste arquivo.');
  }

  let restoredMediaCount = 0;
  if (Array.isArray(obj.mediaBlobs)) {
    const existingMeta = loadPresentationMediaMeta();
    const existingMetaIds = new Set(existingMeta.map((m) => m.id));
    const addedMeta = [...existingMeta];

    const SAFE_DATA_URL_RE =
      /^data:(image\/(png|jpe?g|webp|gif)|video\/(mp4|webm|quicktime));base64,/i;

    for (const item of obj.mediaBlobs.slice(0, MAX_EMBEDDED_MEDIA_ITEMS)) {
      if (!item || typeof item.id !== 'string' || typeof item.dataUrl !== 'string') continue;
      const trimmedId = item.id.trim();
      if (!trimmedId || trimmedId.startsWith('/assets/') || trimmedId.startsWith('./assets/')) {
        continue;
      }
      if (!SAFE_DATA_URL_RE.test(item.dataUrl)) continue;
      try {
        const blob = await dataUrlToBlob(item.dataUrl);
        if (blob.size > MAX_EMBED_BYTES) continue;
        await saveMediaBlob(trimmedId, blob);
        restoredMediaCount += 1;
        if (!existingMetaIds.has(trimmedId)) {
          existingMetaIds.add(trimmedId);
          const safeMime = blob.type || (item.kind === 'video' ? 'video/mp4' : 'image/png');
          addedMeta.unshift({
            id: trimmedId,
            name: typeof item.name === 'string' && item.name.trim() ? item.name : 'Mídia importada',
            kind: item.kind === 'video' ? 'video' : 'image',
            mimeType: safeMime,
            fit: 'contain',
            includeInCarousel: false,
            createdAt: Date.now(),
          });
        }
      } catch {
        // Ignore broken embedded media item
      }
    }

    if (addedMeta.length !== existingMeta.length) {
      savePresentationMediaMeta(addedMeta);
    }
  }

  const now = Date.now();
  const needsFreshId = existingIds.has(record.id);
  const finalId = needsFreshId
    ? `art-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    : record.id;

  const finalRecord: StudioArtRecord = {
    ...record,
    id: finalId,
    draft: {
      ...record.draft,
      id: finalId,
      name: needsFreshId ? `${record.draft.name} (Importada)` : record.draft.name,
      updatedAt: now,
    },
    published: record.published
      ? {
          ...record.published,
          id: finalId,
          updatedAt: now,
        }
      : null,
    updatedAt: now,
  };

  return { record: finalRecord, restoredMediaCount };
}
