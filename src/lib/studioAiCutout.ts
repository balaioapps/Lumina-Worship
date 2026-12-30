/**
 * High-quality offline neural background removal powered by @imgly/background-removal (ONNX/WASM + WebGPU).
 *
 * Quality pipeline:
 * 1. Default model is `isnet_fp16` (balanced high precision) with optional `isnet` (full FP32 max precision)
 *    instead of the lossy `isnet_quint8` quantized model.
 * 2. Pads non-square photos with edge-replicated border pixels before inference so ISNet never distorts
 *    vertical portraits or wide stage shots into a 1:1 square.
 * 3. Extracts raw `image/x-alpha8` mask via `segmentForeground` (zero PNG roundtrip) and crops back
 *    to the exact original aspect ratio.
 * 4. Runs a fast separable Guided Filter (guided by the original full-resolution RGB image) to snap
 *    soft mask edges onto hair strands, shoulders, microphones, glasses, and crisp clothing borders.
 * 5. Cleans faint residual background haze with a smooth alpha curve and applies multi-pass foreground
 *    color decontamination (de-halo) so semi-transparent border pixels never carry background fringes.
 * 6. Saves the non-destructive transparent PNG in IndexedDB (`imageOriginalMediaId` is preserved).
 */

import {
  loadMediaBlob,
  loadPresentationMediaMeta,
  saveMediaBlob,
  savePresentationMediaMeta,
} from './mediaStorage';

export type AiCutoutQuality = 'balanced' | 'high';

export interface AiCutoutProgress {
  stage: 'preparing' | 'downloading' | 'segmenting' | 'refining' | 'saving';
  percent: number;
  label: string;
}

export interface AiCutoutResult {
  mediaId: string;
  blob: Blob;
  width: number;
  height: number;
  model: 'isnet_fp16' | 'isnet';
  usedGpu: boolean;
}

const QUALITY_PREF_KEY = 'lumina_studio_bg_removal_quality_v1';
const CACHED_MODELS_KEY = 'lumina_studio_bg_removal_cached_models_v1';

function readCachedModelsMap(): Partial<Record<AiCutoutQuality, boolean>> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(CACHED_MODELS_KEY);
    return raw ? (JSON.parse(raw) as Partial<Record<AiCutoutQuality, boolean>>) : {};
  } catch {
    return {};
  }
}

function markAiModelCached(quality: AiCutoutQuality): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const map = readCachedModelsMap();
    map[quality] = true;
    localStorage.setItem(CACHED_MODELS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function loadAiCutoutQuality(): AiCutoutQuality {
  if (typeof localStorage === 'undefined') return 'balanced';
  try {
    const raw = localStorage.getItem(QUALITY_PREF_KEY);
    return raw === 'high' ? 'high' : 'balanced';
  } catch {
    return 'balanced';
  }
}

export function saveAiCutoutQuality(quality: AiCutoutQuality): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(QUALITY_PREF_KEY, quality);
  } catch {
    // ignore storage quota errors
  }
}

function qualityToModel(quality: AiCutoutQuality): 'isnet_fp16' | 'isnet' {
  return quality === 'high' ? 'isnet' : 'isnet_fp16';
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function isLikelyMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
}

async function hasUsableWebGpu(): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {
    gpu?: { requestAdapter?: () => Promise<unknown | null> };
  };
  if (!nav.gpu || typeof nav.gpu.requestAdapter !== 'function') return false;
  try {
    const adapter = await nav.gpu.requestAdapter();
    return Boolean(adapter);
  } catch {
    return false;
  }
}

/**
 * Checks whether the neural segmentation model assets are already cached locally.
 */
export async function isAiCutoutModelCached(quality?: AiCutoutQuality): Promise<boolean> {
  if (quality && readCachedModelsMap()[quality]) return true;
  if (typeof caches === 'undefined') return false;
  const targetModel = quality ? qualityToModel(quality) : null;
  try {
    const names = await caches.keys();
    for (const name of names) {
      if (name === 'lumina-ai-bg-v1' || name.includes('imgly') || name.includes('bg-removal')) {
        const cache = await caches.open(name);
        const keys = await cache.keys();
        if (targetModel) {
          if (keys.some((req) => req.url.includes(targetModel))) return true;
        } else if (
          keys.some(
            (req) =>
              req.url.includes('staticimgly') ||
              req.url.includes('isnet_fp16') ||
              req.url.includes('/isnet') ||
              req.url.includes('.onnx')
          )
        ) {
          return true;
        }
      }
    }
    return false;
  } catch {
    return false;
  }
}

function loadHtmlImageFromSource(
  src: string | Blob
): Promise<{ img: HTMLImageElement; revoke?: () => void }> {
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
      reject(new Error('Não foi possível abrir a foto para remover o fundo com IA.'));
    };
    img.src = url;
  });
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Falha ao salvar a imagem sem fundo.'));
      },
      'image/png',
      1
    );
  });
}

function parseAlpha8Mime(type: string): { w: number; h: number } | null {
  const wm = /width=(\d+)/i.exec(type);
  const hm = /height=(\d+)/i.exec(type);
  if (!wm || !hm) return null;
  const w = Number(wm[1]);
  const h = Number(hm[1]);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1) return null;
  return { w, h };
}

/**
 * Prepares BOTH:
 * - High-resolution original canvas pixels (for crisp final output & guided matting)
 * - Aspect-ratio-preserving square padded blob (so ISNet does not squish portraits or wide shots)
 */
async function prepareOriginalAndSquareInput(
  source: string | Blob,
  maxEdge: number
): Promise<{
  origWidth: number;
  origHeight: number;
  origImageData: ImageData;
  paddedBlob: Blob;
  padX: number;
  padY: number;
  padSide: number;
  inferEdge: number;
}> {
  const { img, revoke } = await loadHtmlImageFromSource(source);
  let origCanvas: HTMLCanvasElement | null = null;
  let sqCanvas: HTMLCanvasElement | null = null;
  try {
    const natW = Math.max(1, img.naturalWidth || img.width || 1);
    const natH = Math.max(1, img.naturalHeight || img.height || 1);
    const scale = Math.min(1, maxEdge / Math.max(natW, natH));
    const origWidth = Math.max(1, Math.round(natW * scale));
    const origHeight = Math.max(1, Math.round(natH * scale));

    origCanvas = document.createElement('canvas');
    origCanvas.width = origWidth;
    origCanvas.height = origHeight;
    const origCtx = origCanvas.getContext('2d', { willReadFrequently: true });
    if (!origCtx) throw new Error('Contexto gráfico indisponível neste navegador.');
    origCtx.imageSmoothingEnabled = true;
    origCtx.imageSmoothingQuality = 'high';
    origCtx.drawImage(img, 0, 0, origWidth, origHeight);
    const origImageData = origCtx.getImageData(0, 0, origWidth, origHeight);

    // Pad into a square (capped at 1024px since ISNet runs natively at 1024×1024)
    const maxSide = Math.max(origWidth, origHeight);
    const inferEdge = Math.min(1024, maxSide);
    sqCanvas = document.createElement('canvas');
    sqCanvas.width = inferEdge;
    sqCanvas.height = inferEdge;
    const sqCtx = sqCanvas.getContext('2d');
    if (!sqCtx) throw new Error('Contexto gráfico indisponível neste navegador.');
    sqCtx.imageSmoothingEnabled = true;
    sqCtx.imageSmoothingQuality = 'high';

    const drawScale = inferEdge / maxSide;
    const drawW = Math.max(1, Math.round(origWidth * drawScale));
    const drawH = Math.max(1, Math.round(origHeight * drawScale));
    const padX = Math.floor((inferEdge - drawW) / 2);
    const padY = Math.floor((inferEdge - drawH) / 2);

    // Edge-stretch border padding avoids harsh black/white bars confusing edge neurons
    if (padX > 0) {
      sqCtx.drawImage(origCanvas, 0, 0, 1, origHeight, 0, padY, padX, drawH);
      sqCtx.drawImage(
        origCanvas,
        origWidth - 1,
        0,
        1,
        origHeight,
        padX + drawW,
        padY,
        inferEdge - (padX + drawW),
        drawH
      );
    }
    if (padY > 0) {
      sqCtx.drawImage(origCanvas, 0, 0, origWidth, 1, padX, 0, drawW, padY);
      sqCtx.drawImage(
        origCanvas,
        0,
        origHeight - 1,
        origWidth,
        1,
        padX,
        padY + drawH,
        drawW,
        inferEdge - (padY + drawH)
      );
      if (padX > 0) {
        sqCtx.drawImage(origCanvas, 0, 0, 1, 1, 0, 0, padX, padY);
        sqCtx.drawImage(origCanvas, origWidth - 1, 0, 1, 1, padX + drawW, 0, inferEdge - (padX + drawW), padY);
        sqCtx.drawImage(origCanvas, 0, origHeight - 1, 1, 1, 0, padY + drawH, padX, inferEdge - (padY + drawH));
        sqCtx.drawImage(
          origCanvas,
          origWidth - 1,
          origHeight - 1,
          1,
          1,
          padX + drawW,
          padY + drawH,
          inferEdge - (padX + drawW),
          inferEdge - (padY + drawH)
        );
      }
    }
    sqCtx.drawImage(origCanvas, 0, 0, origWidth, origHeight, padX, padY, drawW, drawH);

    const paddedBlob = await canvasToPngBlob(sqCanvas);

    return {
      origWidth,
      origHeight,
      origImageData,
      paddedBlob,
      padX,
      padY,
      padSide: inferEdge,
      inferEdge,
    };
  } finally {
    if (sqCanvas) {
      sqCanvas.width = 0;
      sqCanvas.height = 0;
    }
    if (origCanvas) {
      origCanvas.width = 0;
      origCanvas.height = 0;
    }
    revoke?.();
  }
}

/**
 * Separable O(N) sliding-window box filter for Float32Array images.
 */
function boxFilterFloat(
  src: Float32Array,
  w: number,
  h: number,
  r: number,
  tmp: Float32Array,
  out: Float32Array
): void {
  const diam = r * 2 + 1;
  const invD = 1 / diam;

  // Horizontal pass -> tmp
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = src[row] * (r + 1);
    for (let x = 1; x <= r; x++) {
      sum += src[row + (x < w ? x : w - 1)];
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum * invD;
      const addIdx = x + r + 1;
      const remIdx = x - r;
      sum += src[row + (addIdx < w ? addIdx : w - 1)] - src[row + (remIdx > 0 ? remIdx : 0)];
    }
  }

  // Vertical pass -> out
  for (let x = 0; x < w; x++) {
    let sum = tmp[x] * (r + 1);
    for (let y = 1; y <= r; y++) {
      sum += tmp[(y < h ? y : h - 1) * w + x];
    }
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum * invD;
      const addY = y + r + 1;
      const remY = y - r;
      sum += tmp[(addY < h ? addY : h - 1) * w + x] - tmp[(remY > 0 ? remY : 0) * w + x];
    }
  }
}

/**
 * Fast grayscale Guided Filter (He et al.) that snaps blurry mask edges onto the real
 * high-resolution luminance boundaries (hair strands, shoulders, microphones, glasses).
 * Only blends strongly in the narrow uncertainty band so flat interiors stay untouched.
 */
function refineAlphaWithGuidedFilter(
  alpha: Float32Array,
  rgba: Uint8ClampedArray,
  w: number,
  h: number
): Float32Array {
  const n = w * h;
  const radius = Math.max(2, Math.min(5, Math.round(Math.max(w, h) / 420)));
  const eps = 0.0025; // tight edge preservation around hair/clothes

  const guide = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    guide[i] = (0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2]) / 255;
  }

  const tmp = new Float32Array(n);
  const meanI = new Float32Array(n);
  const meanP = new Float32Array(n);
  const prodII = new Float32Array(n);
  const prodIP = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const g = guide[i];
    prodII[i] = g * g;
    prodIP[i] = g * alpha[i];
  }

  boxFilterFloat(guide, w, h, radius, tmp, meanI);
  boxFilterFloat(alpha, w, h, radius, tmp, meanP);

  const corrII = new Float32Array(n);
  const corrIP = new Float32Array(n);
  boxFilterFloat(prodII, w, h, radius, tmp, corrII);
  boxFilterFloat(prodIP, w, h, radius, tmp, corrIP);

  const a = new Float32Array(n);
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const mi = meanI[i];
    const mp = meanP[i];
    const varI = Math.max(0, corrII[i] - mi * mi);
    const covIP = corrIP[i] - mi * mp;
    const ai = covIP / (varI + eps);
    a[i] = ai;
    b[i] = mp - ai * mi;
  }

  const meanA = new Float32Array(n);
  const meanB = new Float32Array(n);
  boxFilterFloat(a, w, h, radius, tmp, meanA);
  boxFilterFloat(b, w, h, radius, tmp, meanB);

  const refined = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const raw = alpha[i];
    const q = Math.max(0, Math.min(1, meanA[i] * guide[i] + meanB[i]));
    // Apply guided matting strongly along soft edges while keeping deep BG/FG crisp
    const edgeWeight = Math.min(1, Math.min(raw, 1 - raw) * 5.0);
    let val = raw * (1 - edgeWeight * 0.72) + q * (edgeWeight * 0.72);
    // Clean faint residual background haze & solidify high-confidence interiors
    if (val < 0.035) {
      val = 0;
    } else if (val > 0.965) {
      val = 1;
    } else {
      val = (val - 0.035) / (0.965 - 0.035);
    }
    refined[i] = val;
  }
  return refined;
}

/**
 * Multi-pass foreground color bleeding / decontamination.
 * Replaces background-tinted RGB on semi-transparent border pixels with the nearest
 * confident opaque foreground colors, completely eliminating white/colored halos!
 */
function decontaminateForegroundEdges(
  outRgba: Uint8ClampedArray,
  alpha: Float32Array,
  w: number,
  h: number
): void {
  const n = w * h;
  // Color buffer & confidence weight
  const curR = new Float32Array(n);
  const curG = new Float32Array(n);
  const curB = new Float32Array(n);
  const curW = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const a = alpha[i];
    const o = i * 4;
    if (a >= 0.88) {
      curR[i] = outRgba[o];
      curG[i] = outRgba[o + 1];
      curB[i] = outRgba[o + 2];
      curW[i] = 1;
    }
  }

  const nextR = new Float32Array(n);
  const nextG = new Float32Array(n);
  const nextB = new Float32Array(n);
  const nextW = new Float32Array(n);

  // Propagate clean interior foreground color outward across the 5px edge zone
  const passes = 5;
  for (let pass = 0; pass < passes; pass++) {
    nextR.set(curR);
    nextG.set(curG);
    nextB.set(curB);
    nextW.set(curW);

    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const i = row + x;
        if (curW[i] >= 1) continue;
        // Only compute inside or right next to visible pixels
        if (alpha[i] < 0.01 && pass > 2) continue;

        let sr = 0;
        let sg = 0;
        let sb = 0;
        let sw = 0;

        const neighbors = [i - 1, i + 1, i - w, i + w, i - w - 1, i - w + 1, i + w - 1, i + w + 1];
        for (let k = 0; k < 8; k++) {
          const ni = neighbors[k];
          const nw = curW[ni];
          if (nw > 0) {
            const spatial = k < 4 ? 1.0 : 0.7;
            const wt = nw * spatial;
            sr += curR[ni] * wt;
            sg += curG[ni] * wt;
            sb += curB[ni] * wt;
            sw += wt;
          }
        }
        if (sw > 0) {
          nextR[i] = sr / sw;
          nextG[i] = sg / sw;
          nextB[i] = sb / sw;
          nextW[i] = Math.min(0.99, 0.75);
        }
      }
    }
    curR.set(nextR);
    curG.set(nextG);
    curB.set(nextB);
    curW.set(nextW);
  }

  for (let i = 0; i < n; i++) {
    const a = alpha[i];
    const o = i * 4;
    if (a <= 0) {
      outRgba[o] = 0;
      outRgba[o + 1] = 0;
      outRgba[o + 2] = 0;
      outRgba[o + 3] = 0;
      continue;
    }
    if (a < 0.92 && curW[i] > 0) {
      // Strongly blend toward clean interior foreground color near outer edges
      const blend = Math.min(1, (1 - a) * 1.15);
      outRgba[o] = Math.round(outRgba[o] * (1 - blend) + curR[i] * blend);
      outRgba[o + 1] = Math.round(outRgba[o + 1] * (1 - blend) + curG[i] * blend);
      outRgba[o + 2] = Math.round(outRgba[o + 2] * (1 - blend) + curB[i] * blend);
    }
    outRgba[o + 3] = Math.round(a * 255);
  }
}

/**
 * Bilinearly samples the cropped alpha region from the square inference mask
 * onto the original high-resolution image dimensions.
 */
function cropAndUpsampleAlphaMask(
  rawMask: Uint8Array,
  maskW: number,
  maskH: number,
  padX: number,
  padY: number,
  padSide: number,
  outW: number,
  outH: number
): Float32Array {
  const sxScale = maskW / padSide;
  const syScale = maskH / padSide;
  const cropX = padX * sxScale;
  const cropY = padY * syScale;
  const cropW = Math.max(1, (padSide - padX * 2) * sxScale);
  const cropH = Math.max(1, (padSide - padY * 2) * syScale);

  const out = new Float32Array(outW * outH);
  for (let y = 0; y < outH; y++) {
    const sy = cropY + ((y + 0.5) / outH) * cropH - 0.5;
    const y0 = Math.max(0, Math.min(maskH - 1, Math.floor(sy)));
    const y1 = Math.max(0, Math.min(maskH - 1, y0 + 1));
    const fy = Math.max(0, Math.min(1, sy - y0));
    const row0 = y0 * maskW;
    const row1 = y1 * maskW;

    for (let x = 0; x < outW; x++) {
      const sx = cropX + ((x + 0.5) / outW) * cropW - 0.5;
      const x0 = Math.max(0, Math.min(maskW - 1, Math.floor(sx)));
      const x1 = Math.max(0, Math.min(maskW - 1, x0 + 1));
      const fx = Math.max(0, Math.min(1, sx - x0));

      const v00 = rawMask[row0 + x0];
      const v10 = rawMask[row0 + x1];
      const v01 = rawMask[row1 + x0];
      const v11 = rawMask[row1 + x1];
      const top = v00 + (v10 - v00) * fx;
      const bot = v01 + (v11 - v01) * fx;
      out[y * outW + x] = (top + (bot - top) * fy) / 255;
    }
  }
  return out;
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
  return {
    mediaId,
    blob,
    width: canvas.width,
    height: canvas.height,
    model: qualityToModel(loadAiCutoutQuality()),
    usedGpu: false,
  };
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
 * Runs high-precision on-device background removal using @imgly/background-removal
 * with aspect-ratio-safe padding, guided edge matting, and foreground color decontamination.
 */
export async function runAiBackgroundRemoval(opts: {
  source: Blob | string;
  layerName?: string;
  quality?: AiCutoutQuality;
  onProgress?: (p: AiCutoutProgress) => void;
}): Promise<AiCutoutResult> {
  const { source, layerName = 'Foto', onProgress } = opts;
  const quality = opts.quality ?? loadAiCutoutQuality();
  const model = qualityToModel(quality);
  const cached = await isAiCutoutModelCached(quality);

  if (!cached && typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error(
      'Conecte à internet apenas uma vez para baixar o modelo de IA (depois funciona 100% offline no aparelho).'
    );
  }

  onProgress?.({
    stage: 'preparing',
    percent: 6,
    label: 'Preparando imagem em alta resolução...',
  });

  const maxEdge = isLikelyMobileDevice() ? 1536 : 1920;
  const prepared = await prepareOriginalAndSquareInput(source, maxEdge);
  const preferGpu = await hasUsableWebGpu();

  onProgress?.({
    stage: cached ? 'segmenting' : 'downloading',
    percent: 14,
    label: cached
      ? 'Carregando IA offline...'
      : quality === 'high'
        ? 'Baixando IA de máxima precisão (1ª vez)...'
        : 'Baixando IA equilibrada (1ª vez)...',
  });

  const { segmentForeground } = await import('@imgly/background-removal');

  const runWithDevice = async (device: 'gpu' | 'cpu'): Promise<Blob> =>
    segmentForeground(prepared.paddedBlob, {
      model,
      device,
      proxyToWorker: false,
      output: {
        format: 'image/x-alpha8',
        quality: 1,
      },
      progress: (key: string, current: number, total: number) => {
        const ratio = total > 0 ? Math.max(0, Math.min(1, current / total)) : 0;
        const isFetch = key.startsWith('fetch:');
        if (isFetch) {
          onProgress?.({
            stage: 'downloading',
            percent: Math.round(14 + ratio * 44),
            label: cached
              ? 'Abrindo IA salva no aparelho...'
              : `Baixando IA (${Math.round(ratio * 100)}%)...`,
          });
        } else {
          onProgress?.({
            stage: 'segmenting',
            percent: Math.round(58 + ratio * 22),
            label: 'Identificando pessoa e detalhes...',
          });
        }
      },
    });

  let alphaBlob: Blob;
  let usedGpu = false;
  try {
    if (preferGpu) {
      try {
        alphaBlob = await runWithDevice('gpu');
        usedGpu = true;
      } catch {
        // Fallback seamlessly to WASM CPU when WebGPU fails on mobile/driver edge cases
        alphaBlob = await runWithDevice('cpu');
        usedGpu = false;
      }
    } else {
      alphaBlob = await runWithDevice('cpu');
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (/memory|oom|abort|allocation/i.test(msg)) {
      throw new Error(
        'Memória insuficiente no aparelho para remover o fundo desta foto. Tente o modo Equilibrado ou ajuste com pincel.'
      );
    }
    throw new Error(
      cached
        ? 'Falha ao remover o fundo com a IA local.'
        : 'Não foi possível baixar o modelo de IA. Verifique sua conexão na primeira utilização.'
    );
  }

  onProgress?.({
    stage: 'refining',
    percent: 84,
    label: 'Refinando cabelo e bordas...',
  });

  // Extract raw alpha8 bytes at inference resolution
  const parsed = parseAlpha8Mime(alphaBlob.type);
  const rawBytes = new Uint8Array(await alphaBlob.arrayBuffer());
  const maskW = parsed?.w ?? prepared.inferEdge;
  const maskH = parsed?.h ?? prepared.inferEdge;

  if (rawBytes.length < maskW * maskH) {
    throw new Error('Máscara retornada pela IA está incompleta.');
  }

  // Yield briefly so the progress label paints smoothly before CPU matting
  await new Promise((r) => setTimeout(r, 16));

  const upsampledAlpha = cropAndUpsampleAlphaMask(
    rawBytes,
    maskW,
    maskH,
    prepared.padX,
    prepared.padY,
    prepared.padSide,
    prepared.origWidth,
    prepared.origHeight
  );

  const refinedAlpha = refineAlphaWithGuidedFilter(
    upsampledAlpha,
    prepared.origImageData.data,
    prepared.origWidth,
    prepared.origHeight
  );

  const outRgba = new Uint8ClampedArray(prepared.origImageData.data);
  decontaminateForegroundEdges(outRgba, refinedAlpha, prepared.origWidth, prepared.origHeight);

  onProgress?.({
    stage: 'saving',
    percent: 94,
    label: 'Salvando imagem sem fundo...',
  });

  const outCanvas = document.createElement('canvas');
  let resultBlob: Blob;
  try {
    outCanvas.width = prepared.origWidth;
    outCanvas.height = prepared.origHeight;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) throw new Error('Contexto gráfico indisponível neste navegador.');
    outCtx.putImageData(new ImageData(outRgba, prepared.origWidth, prepared.origHeight), 0, 0);
    resultBlob = await canvasToPngBlob(outCanvas);
  } finally {
    outCanvas.width = 0;
    outCanvas.height = 0;
  }

  markAiModelCached(quality);
  const mediaId = await registerSavedCutoutBlob(resultBlob, `${layerName} · Sem fundo`);

  onProgress?.({
    stage: 'saving',
    percent: 100,
    label: 'Pronto!',
  });

  return {
    mediaId,
    blob: resultBlob,
    width: prepared.origWidth,
    height: prepared.origHeight,
    model,
    usedGpu,
  };
}
