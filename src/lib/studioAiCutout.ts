/**
 * Offline neural background removal powered by @imgly/background-removal (ONNX/WASM).
 *
 * - Lazy-loaded only when user runs AI cutout so initial app boot stays fast.
 * - Pre-scales oversized smartphone photos to prevent Mobile Safari OOM crashes.
 * - Saves the resulting transparent PNG persistently in IndexedDB (non-destructive:
 *   callers keep imageOriginalMediaId so users can always brush-refine or revert).
 * - Model weights are cached by the browser / Service Worker for 100% offline reuse.
 */

import {
  loadMediaBlob,
  loadPresentationMediaMeta,
  saveMediaBlob,
  savePresentationMediaMeta,
} from './mediaStorage';

export interface AiCutoutProgress {
  stage: 'preparing' | 'downloading' | 'segmenting' | 'saving';
  percent: number;
  label: string;
}

export interface AiCutoutResult {
  mediaId: string;
  blob: Blob;
  width: number;
  height: number;
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function isLikelyMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
}

/**
 * Checks whether the neural segmentation model assets are already cached locally.
 */
export async function isAiCutoutModelCached(): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  try {
    const names = await caches.keys();
    for (const name of names) {
      if (name === 'lumina-ai-bg-v1' || name.includes('imgly') || name.includes('bg-removal')) {
        const cache = await caches.open(name);
        const keys = await cache.keys();
        if (keys.some((req) => req.url.includes('staticimgly') || req.url.includes('.onnx') || req.url.includes('.wasm'))) {
          return true;
        }
      }
    }
    return false;
  } catch {
    return false;
  }
}

function loadHtmlImageFromSource(src: string | Blob): Promise<{ img: HTMLImageElement; revoke?: () => void }> {
  return new Promise((resolve, reject) => {
    const isBlob = typeof src !== 'string';
    const url = isBlob ? URL.createObjectURL(src) : src;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      resolve({
        img,
        revoke: isBlob ? () => URL.revokeObjectURL(url) : undefined,
      });
    };
    img.onerror = () => {
      if (isBlob) URL.revokeObjectURL(url);
      reject(new Error('Não foi possível abrir a foto para recorte com IA.'));
    };
    img.src = url;
  });
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Falha ao salvar o PNG recortado.'));
      },
      'image/png',
      1
    );
  });
}

async function prepareSafeInputBlob(source: string | Blob, maxEdge: number): Promise<{
  blob: Blob;
  width: number;
  height: number;
}> {
  const { img, revoke } = await loadHtmlImageFromSource(source);
  try {
    const natW = Math.max(1, img.naturalWidth || img.width || 1);
    const natH = Math.max(1, img.naturalHeight || img.height || 1);
    const scale = Math.min(1, maxEdge / Math.max(natW, natH));
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Contexto gráfico indisponível neste navegador.');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await canvasToPngBlob(canvas);
    canvas.width = 0;
    canvas.height = 0;
    return { blob, width: w, height: h };
  } finally {
    revoke?.();
  }
}

export async function registerSavedCutoutBlob(
  blob: Blob,
  label: string
): Promise<string> {
  const mediaId = uid('cutout-ai');
  await saveMediaBlob(mediaId, blob);
  const existing = loadPresentationMediaMeta();
  savePresentationMediaMeta([
    {
      id: mediaId,
      name: label,
      kind: 'image',
      mimeType: blob.type || 'image/png',
      fit: 'contain',
      includeInCarousel: false,
      createdAt: Date.now(),
    },
    ...existing.filter((m) => m.id !== mediaId),
  ]);
  return mediaId;
}

export async function saveCutoutCanvasToMedia(
  canvas: HTMLCanvasElement,
  label: string
): Promise<AiCutoutResult> {
  const blob = await canvasToPngBlob(canvas);
  const mediaId = await registerSavedCutoutBlob(blob, label);
  return { mediaId, blob, width: canvas.width, height: canvas.height };
}

/**
 * Resolves a media source (prefers IndexedDB blob directly for 100% offline reliability).
 */
export async function resolveMediaSourceForProcessing(
  mediaId: string | null | undefined,
  fallbackUrl?: string | null
): Promise<Blob | string> {
  if (mediaId) {
    try {
      const blob = await loadMediaBlob(mediaId);
      if (blob) return blob;
    } catch {
      // fall through to fallbackUrl
    }
  }
  if (fallbackUrl) return fallbackUrl;
  throw new Error('Imagem não encontrada no armazenamento local.');
}

/**
 * Runs neural background segmentation on-device using @imgly/background-removal.
 * Persists the resulting transparent PNG in IndexedDB.
 */
export async function runAiBackgroundRemoval(opts: {
  source: Blob | string;
  layerName?: string;
  onProgress?: (p: AiCutoutProgress) => void;
}): Promise<AiCutoutResult> {
  const { source, layerName = 'Foto', onProgress } = opts;
  const cached = await isAiCutoutModelCached();

  if (!cached && typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error(
      'Conecte à internet apenas uma vez para baixar o modelo de IA (depois ele fica salvo 100% offline no aparelho).'
    );
  }

  onProgress?.({
    stage: 'preparing',
    percent: 8,
    label: 'Preparando imagem...',
  });

  const maxEdge = isLikelyMobileDevice() ? 1024 : 1440;
  const prepared = await prepareSafeInputBlob(source, maxEdge);

  onProgress?.({
    stage: cached ? 'segmenting' : 'downloading',
    percent: 16,
    label: cached ? 'Carregando motor de IA offline...' : 'Baixando modelo IA para uso offline (1ª vez)...',
  });

  const { removeBackground } = await import('@imgly/background-removal');

  let resultBlob: Blob;
  try {
    resultBlob = await removeBackground(prepared.blob, {
      model: 'isnet_quint8',
      device: 'cpu',
      proxyToWorker: false,
      output: {
        format: 'image/png',
        quality: 1,
      },
      progress: (key: string, current: number, total: number) => {
        const ratio = total > 0 ? Math.max(0, Math.min(1, current / total)) : 0;
        const isFetch = key.startsWith('fetch:');
        if (isFetch) {
          onProgress?.({
            stage: 'downloading',
            percent: Math.round(16 + ratio * 48),
            label: cached
              ? 'Abrindo modelo salvo no aparelho...'
              : `Baixando IA offline (${Math.round(ratio * 100)}%)...`,
          });
        } else {
          onProgress?.({
            stage: 'segmenting',
            percent: Math.round(64 + ratio * 28),
            label: 'Recortando pessoa e detalhes...',
          });
        }
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (/memory|oom|abort|allocation/i.test(msg)) {
      throw new Error(
        'Memória insuficiente no aparelho para recortar esta foto. Tente reduzir o tamanho ou usar o modo manual.'
      );
    }
    throw new Error(
      cached
        ? 'Falha ao processar o recorte com IA local.'
        : 'Não foi possível baixar o modelo de IA. Verifique sua conexão na primeira utilização.'
    );
  }

  onProgress?.({
    stage: 'saving',
    percent: 94,
    label: 'Salvando recorte transparente...',
  });

  const mediaId = await registerSavedCutoutBlob(resultBlob, `${layerName} · Recorte IA`);

  onProgress?.({
    stage: 'saving',
    percent: 100,
    label: 'Pronto!',
  });

  return {
    mediaId,
    blob: resultBlob,
    width: prepared.width,
    height: prepared.height,
  };
}
