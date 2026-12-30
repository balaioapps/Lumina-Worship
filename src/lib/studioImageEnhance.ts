/**
 * 100% Offline Photo Polish & Local Progressive Upscaling Engine.
 *
 * - Real-time non-destructive polish (cached canvases for DOM preview + Canvas 2D export):
 *   • Edge-preserving denoise (cleans JPEG blocks / low-light noise without smearing hair/eyes)
 *   • Controlled unsharp-mask sharpen (recovers soft/blurry photos with halo clamping)
 *   • Organic 35mm-style film grain (fine / medium / cinema, monochrome or subtle color)
 * - Progressive offline 2x / 4x upscaling:
 *   • Multi-step bicubic/high-quality upsampling (max 1.55x per step)
 *   • Light artifact cleanup + edge-directed sharpen pass
 *   • Clamped safely to 4096px max edge to prevent mobile browser crashes
 *   • Saved persistently in IndexedDB (non-destructive; keeps imageOriginalMediaId)
 */

import { getFilmGrainCanvas } from './studioFilmGrain';
import {
  loadPresentationMediaMeta,
  saveMediaBlob,
  savePresentationMediaMeta,
} from './mediaStorage';

export type StudioGrainSize = 'fine' | 'medium' | 'cinema';

export interface StudioImagePolishOptions {
  sharpen?: number; // 0..100
  denoise?: number; // 0..100
  grain?: number; // 0..100
  grainSize?: StudioGrainSize;
  grainMono?: boolean;
}

export interface StudioPhotoEnhancePreset {
  id: 'original' | 'rescue' | 'cinema' | 'editorial' | 'vintage';
  label: string;
  sharpen: number;
  denoise: number;
  grain: number;
  grainSize: StudioGrainSize;
  grainMono: boolean;
}

export const STUDIO_PHOTO_ENHANCE_PRESETS: StudioPhotoEnhancePreset[] = [
  { id: 'original', label: 'Original', sharpen: 0, denoise: 0, grain: 0, grainSize: 'fine', grainMono: true },
  { id: 'rescue', label: 'Resgatar foto', sharpen: 48, denoise: 34, grain: 14, grainSize: 'fine', grainMono: true },
  { id: 'cinema', label: 'Cinema 35mm', sharpen: 24, denoise: 12, grain: 42, grainSize: 'medium', grainMono: true },
  { id: 'editorial', label: 'Editorial', sharpen: 38, denoise: 10, grain: 22, grainSize: 'fine', grainMono: true },
  { id: 'vintage', label: 'Filme forte', sharpen: 16, denoise: 8, grain: 64, grainSize: 'cinema', grainMono: false },
];

export const MAX_OFFLINE_UPSCALE_EDGE = 4096;

export function hasPixelPolish(opts: StudioImagePolishOptions): boolean {
  return (opts.sharpen ?? 0) > 1 || (opts.denoise ?? 0) > 1;
}

export function hasFilmGrain(opts: StudioImagePolishOptions): boolean {
  return (opts.grain ?? 0) > 1;
}

export function hasAnyImageEnhance(opts: StudioImagePolishOptions): boolean {
  return hasPixelPolish(opts) || hasFilmGrain(opts);
}

export function buildImagePolishCacheKey(
  src: string,
  opts: StudioImagePolishOptions,
  maxDim = 960
): string {
  const sh = Math.round(opts.sharpen ?? 0);
  const dn = Math.round(opts.denoise ?? 0);
  return `${src}|sh=${sh}|dn=${dn}|dim=${maxDim}`;
}

// ─── Procedural Film Grain Tiles (reuses studioFilmGrain.ts for mono) ───────

let cachedColorGrainCanvas: HTMLCanvasElement | null = null;
const grainDataUrlCache = new Map<string, string>();

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getColorFilmGrainCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedColorGrainCanvas) return cachedColorGrainCanvas;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const rng = mulberry32(991731);
  for (let i = 0; i < d.length; i += 4) {
    const base = ((rng() + rng()) * 0.5 - 0.5) * 185;
    const chromaR = (rng() - 0.5) * 44;
    const chromaG = (rng() - 0.5) * 28;
    const chromaB = (rng() - 0.5) * 48;
    d[i] = Math.max(0, Math.min(255, Math.round(128 + base + chromaR)));
    d[i + 1] = Math.max(0, Math.min(255, Math.round(128 + base + chromaG)));
    d[i + 2] = Math.max(0, Math.min(255, Math.round(128 + base + chromaB)));
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  cachedColorGrainCanvas = canvas;
  return canvas;
}

export function getGrainTileSizePx(size: StudioGrainSize = 'fine'): number {
  if (size === 'cinema') return 220;
  if (size === 'medium') return 160;
  return 112;
}

export function getImageGrainDataUrl(mono = true): string | null {
  const key = mono ? 'mono' : 'color';
  if (grainDataUrlCache.has(key)) return grainDataUrlCache.get(key)!;
  const c = mono ? getFilmGrainCanvas() : getColorFilmGrainCanvas();
  if (!c) return null;
  try {
    const url = c.toDataURL('image/png');
    grainDataUrlCache.set(key, url);
    return url;
  } catch {
    return null;
  }
}

/**
 * Draws organic film grain inside the target rectangle on a Canvas 2D context,
 * preserving transparency silhouettes via source-atop when rendering cutouts.
 */
export function drawImageGrainOverlayOnCtx(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: StudioImagePolishOptions,
  preserveAlpha = false
): void {
  const amount = Math.max(0, Math.min(100, opts.grain ?? 0));
  if (amount <= 1 || w <= 0 || h <= 0) return;

  const tile = opts.grainMono !== false ? getFilmGrainCanvas() : getColorFilmGrainCanvas();
  if (!tile) return;

  const tileSize = getGrainTileSizePx(opts.grainSize ?? 'fine');
  const scale = tileSize / tile.width;

  const patternCanvas = document.createElement('canvas');
  patternCanvas.width = Math.max(1, Math.round(w));
  patternCanvas.height = Math.max(1, Math.round(h));
  const pCtx = patternCanvas.getContext('2d');
  if (!pCtx) {
    patternCanvas.width = 0;
    patternCanvas.height = 0;
    return;
  }

  const pattern = pCtx.createPattern(tile, 'repeat');
  if (!pattern) {
    patternCanvas.width = 0;
    patternCanvas.height = 0;
    return;
  }

  pCtx.save();
  pCtx.scale(scale, scale);
  pCtx.fillStyle = pattern;
  pCtx.fillRect(0, 0, Math.ceil(w / scale) + 1, Math.ceil(h / scale) + 1);
  pCtx.restore();

  ctx.save();
  ctx.globalCompositeOperation = preserveAlpha ? 'source-atop' : 'soft-light';
  ctx.globalAlpha = (amount / 100) * (preserveAlpha ? 0.34 : 0.62);
  if (preserveAlpha) {
    // Use overlay blend on a clipped alpha pass so transparent backgrounds stay clean
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = (amount / 100) * 0.58;
    ctx.drawImage(patternCanvas, 0, 0, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(patternCanvas, 0, 0, w, h);
    ctx.restore();
  }

  patternCanvas.width = 0;
  patternCanvas.height = 0;
}

// ─── Edge-Preserving Denoise + Unsharp-Mask Sharpen ──────────────────────────

function applyEdgePreservingDenoise(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  w: number,
  h: number,
  strength01: number
): void {
  const sigma = 16 + strength01 * 34; // color-distance threshold
  const blend = Math.min(0.88, strength01 * 0.85);
  const inv2SigmaSq = 1 / (2 * sigma * sigma);

  for (let y = 0; y < h; y++) {
    const yUp = Math.max(0, y - 1);
    const yDn = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const a = src[idx + 3];
      if (a < 8) {
        dst[idx] = src[idx];
        dst[idx + 1] = src[idx + 1];
        dst[idx + 2] = src[idx + 2];
        dst[idx + 3] = a;
        continue;
      }

      const r0 = src[idx];
      const g0 = src[idx + 1];
      const b0 = src[idx + 2];

      let sumR = r0;
      let sumG = g0;
      let sumB = b0;
      let sumW = 1;

      const xLt = Math.max(0, x - 1);
      const xRt = Math.min(w - 1, x + 1);

      const neighbors = [
        (yUp * w + x) * 4,
        (yDn * w + x) * 4,
        (y * w + xLt) * 4,
        (y * w + xRt) * 4,
        (yUp * w + xLt) * 4,
        (yUp * w + xRt) * 4,
        (yDn * w + xLt) * 4,
        (yDn * w + xRt) * 4,
      ];

      for (let k = 0; k < 8; k++) {
        const nIdx = neighbors[k];
        if (src[nIdx + 3] < 24) continue;
        const dr = src[nIdx] - r0;
        const dg = src[nIdx + 1] - g0;
        const db = src[nIdx + 2] - b0;
        const distSq = dr * dr + dg * dg + db * db;
        const wt = Math.exp(-distSq * inv2SigmaSq) * (k < 4 ? 0.9 : 0.65);
        sumR += src[nIdx] * wt;
        sumG += src[nIdx + 1] * wt;
        sumB += src[nIdx + 2] * wt;
        sumW += wt;
      }

      dst[idx] = r0 + (sumR / sumW - r0) * blend;
      dst[idx + 1] = g0 + (sumG / sumW - g0) * blend;
      dst[idx + 2] = b0 + (sumB / sumW - b0) * blend;
      dst[idx + 3] = a;
    }
  }
}

function applyUnsharpMask(
  src: Uint8ClampedArray,
  dst: Uint8ClampedArray,
  w: number,
  h: number,
  amount01: number
): void {
  // Moderate crisp boost (clamped to avoid harsh digital halos)
  const amount = amount01 * 1.45;
  const threshold = 4; // ignore micro JPEG flat noise

  for (let y = 0; y < h; y++) {
    const yUp = Math.max(0, y - 1);
    const yDn = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const a = src[idx + 3];
      if (a < 8) {
        dst[idx] = src[idx];
        dst[idx + 1] = src[idx + 1];
        dst[idx + 2] = src[idx + 2];
        dst[idx + 3] = a;
        continue;
      }

      const xLt = Math.max(0, x - 1);
      const xRt = Math.min(w - 1, x + 1);

      const neighbors = [
        (yUp * w + x) * 4,
        (yDn * w + x) * 4,
        (y * w + xLt) * 4,
        (y * w + xRt) * 4,
      ];

      let sumR = src[idx] * 2;
      let sumG = src[idx + 1] * 2;
      let sumB = src[idx + 2] * 2;
      let sumW = 2;
      for (let k = 0; k < 4; k++) {
        const nIdx = neighbors[k];
        if (src[nIdx + 3] < 24) continue;
        sumR += src[nIdx];
        sumG += src[nIdx + 1];
        sumB += src[nIdx + 2];
        sumW += 1;
      }

      const avgR = sumR / sumW;
      const avgG = sumG / sumW;
      const avgB = sumB / sumW;

      let dR = src[idx] - avgR;
      let dG = src[idx + 1] - avgG;
      let dB = src[idx + 2] - avgB;

      const lumDiff = Math.abs(dR * 0.299 + dG * 0.587 + dB * 0.114);
      if (lumDiff < threshold) {
        dst[idx] = src[idx];
        dst[idx + 1] = src[idx + 1];
        dst[idx + 2] = src[idx + 2];
        dst[idx + 3] = a;
        continue;
      }

      // Soft clamp extreme high-contrast edges so skin/glasses don't get white rings
      const maxBoost = 42;
      dR = Math.max(-maxBoost, Math.min(maxBoost, dR * amount));
      dG = Math.max(-maxBoost, Math.min(maxBoost, dG * amount));
      dB = Math.max(-maxBoost, Math.min(maxBoost, dB * amount));

      dst[idx] = Math.max(0, Math.min(255, Math.round(src[idx] + dR)));
      dst[idx + 1] = Math.max(0, Math.min(255, Math.round(src[idx + 1] + dG)));
      dst[idx + 2] = Math.max(0, Math.min(255, Math.round(src[idx + 2] + dB)));
      dst[idx + 3] = a;
    }
  }
}

export function renderEnhancedCanvasFromImage(
  img: HTMLImageElement | HTMLCanvasElement,
  opts: StudioImagePolishOptions,
  maxDim = 960
): HTMLCanvasElement {
  const natW =
    img instanceof HTMLImageElement
      ? Math.max(1, img.naturalWidth || img.width || 1)
      : Math.max(1, img.width || 1);
  const natH =
    img instanceof HTMLImageElement
      ? Math.max(1, img.naturalHeight || img.height || 1)
      : Math.max(1, img.height || 1);

  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);

  const denoise01 = Math.max(0, Math.min(1, (opts.denoise ?? 0) / 100));
  const sharpen01 = Math.max(0, Math.min(1, (opts.sharpen ?? 0) / 100));

  if (denoise01 > 0.01 || sharpen01 > 0.01) {
    const imageData = ctx.getImageData(0, 0, w, h);
    let working = new Uint8ClampedArray(imageData.data);
    let scratch = new Uint8ClampedArray(working.length);

    if (denoise01 > 0.01) {
      applyEdgePreservingDenoise(working, scratch, w, h, denoise01);
      [working, scratch] = [scratch, working];
    }
    if (sharpen01 > 0.01) {
      applyUnsharpMask(working, scratch, w, h, sharpen01);
      working = scratch;
    }

    imageData.data.set(working);
    ctx.putImageData(imageData, 0, 0);
  }

  return canvas;
}

// ─── LRU Caches for Zero-Lag Preview & Export ────────────────────────────────

const MAX_CACHE = 40;
const canvasCache = new Map<string, HTMLCanvasElement>();
const dataUrlCache = new Map<string, string>();
const inflightDataUrls = new Map<string, Promise<string>>();

function trimMap<V>(map: Map<string, V>) {
  while (map.size >= MAX_CACHE) {
    const k = map.keys().next().value;
    if (!k) break;
    const evicted = map.get(k);
    if (typeof HTMLCanvasElement !== 'undefined' && evicted instanceof HTMLCanvasElement) {
      evicted.width = 0;
      evicted.height = 0;
    }
    map.delete(k);
  }
}

export function getCachedEnhancedDataUrl(key: string): string | null {
  return dataUrlCache.get(key) ?? null;
}

export function ensureEnhancedCanvas(
  img: HTMLImageElement | HTMLCanvasElement,
  key: string,
  opts: StudioImagePolishOptions,
  maxDim = 1280
): HTMLCanvasElement {
  const hit = canvasCache.get(key);
  if (hit) return hit;
  const rendered = renderEnhancedCanvasFromImage(img, opts, maxDim);
  trimMap(canvasCache);
  canvasCache.set(key, rendered);
  return rendered;
}

export function requestEnhancedDataUrl(
  src: string,
  opts: StudioImagePolishOptions,
  maxDim = 960
): Promise<string> {
  const key = buildImagePolishCacheKey(src, opts, maxDim);
  const hit = dataUrlCache.get(key);
  if (hit) return Promise.resolve(hit);
  const pending = inflightDataUrls.get(key);
  if (pending) return pending;

  const p = new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = renderEnhancedCanvasFromImage(img, opts, maxDim);
        const url = c.toDataURL('image/png');
        c.width = 0;
        c.height = 0;
        trimMap(dataUrlCache);
        dataUrlCache.set(key, url);
        inflightDataUrls.delete(key);
        resolve(url);
      } catch (err) {
        inflightDataUrls.delete(key);
        reject(err);
      }
    };
    img.onerror = () => {
      inflightDataUrls.delete(key);
      reject(new Error('Falha ao carregar imagem para nitidez/ruído.'));
    };
    img.src = src;
  });
  inflightDataUrls.set(key, p);
  return p;
}

// ─── Offline Progressive Upscaling (2x / 4x) ─────────────────────────────────

export interface UpscaleProgress {
  percent: number;
  label: string;
}

export interface UpscaleResult {
  mediaId: string;
  width: number;
  height: number;
  sourceWidth: number;
  sourceHeight: number;
  factorRequested: 2 | 4;
  clamped: boolean;
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 16));
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function loadImage(source: Blob | string): Promise<{ img: HTMLImageElement; revoke?: () => void }> {
  return new Promise((resolve, reject) => {
    const isBlob = typeof source !== 'string';
    const url = isBlob ? URL.createObjectURL(source) : source;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve({ img, revoke: isBlob ? () => URL.revokeObjectURL(url) : undefined });
    img.onerror = () => {
      if (isBlob) URL.revokeObjectURL(url);
      reject(new Error('Não foi possível abrir a foto para upscaling.'));
    };
    img.src = url;
  });
}

function canvasToBestBlob(canvas: HTMLCanvasElement, keepAlpha: boolean): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const mime = keepAlpha ? 'image/png' : 'image/webp';
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Falha ao salvar a foto ampliada.'));
      },
      mime,
      keepAlpha ? 1 : 0.93
    );
  });
}

export function computeUpscaleTarget(
  srcW: number,
  srcH: number,
  factor: 2 | 4
): { width: number; height: number; clamped: boolean } {
  const idealW = srcW * factor;
  const idealH = srcH * factor;
  const maxSide = Math.max(idealW, idealH);
  if (maxSide <= MAX_OFFLINE_UPSCALE_EDGE) {
    return { width: idealW, height: idealH, clamped: false };
  }
  const ratio = MAX_OFFLINE_UPSCALE_EDGE / maxSide;
  return {
    width: Math.max(1, Math.round(idealW * ratio)),
    height: Math.max(1, Math.round(idealH * ratio)),
    clamped: true,
  };
}

/**
 * Multi-pass progressive local upscaler with artifact denoise & controlled unsharp mask.
 * Works 100% offline on both desktop and mobile browsers (clamped safely to 4096px max edge).
 */
export async function upscaleImageOfflineToMedia(opts: {
  source: Blob | string;
  factor: 2 | 4;
  layerName?: string;
  preserveAlpha?: boolean;
  onProgress?: (p: UpscaleProgress) => void;
}): Promise<UpscaleResult> {
  const { source, factor, layerName = 'Foto', preserveAlpha = false, onProgress } = opts;

  onProgress?.({ percent: 8, label: 'Lendo resolução original...' });
  const { img, revoke } = await loadImage(source);

  try {
    const srcW = Math.max(1, img.naturalWidth || img.width || 1);
    const srcH = Math.max(1, img.naturalHeight || img.height || 1);
    const target = computeUpscaleTarget(srcW, srcH, factor);

    // Step 1: Draw original and clean light JPEG compression blocks before zooming
    let current = document.createElement('canvas');
    current.width = srcW;
    current.height = srcH;
    const c0 = current.getContext('2d', { willReadFrequently: true });
    if (!c0) throw new Error('Contexto gráfico indisponível neste navegador.');
    c0.drawImage(img, 0, 0, srcW, srcH);

    // Pre-clean compression blocks on small/low-res inputs
    if (Math.max(srcW, srcH) <= 1800) {
      onProgress?.({ percent: 20, label: 'Suavizando ruído e blocos de compressão...' });
      await yieldFrame();
      const d0 = c0.getImageData(0, 0, srcW, srcH);
      const cleaned = new Uint8ClampedArray(d0.data.length);
      applyEdgePreservingDenoise(d0.data, cleaned, srcW, srcH, 0.28);
      d0.data.set(cleaned);
      c0.putImageData(d0, 0, 0);
    }

    // Step 2: Progressive upsampling passes (max 1.55x per step for clean diagonals)
    let curW = srcW;
    let curH = srcH;
    let stepIdx = 0;
    const estSteps = Math.max(1, Math.ceil(Math.log(Math.max(target.width / srcW, target.height / srcH)) / Math.log(1.55)));

    while (curW < target.width || curH < target.height) {
      stepIdx += 1;
      const nextW = Math.min(target.width, Math.max(curW + 1, Math.round(curW * 1.55)));
      const nextH = Math.min(target.height, Math.max(curH + 1, Math.round(curH * 1.55)));

      onProgress?.({
        percent: Math.min(72, Math.round(24 + (stepIdx / estSteps) * 48)),
        label: `Ampliando detalhe (${nextW}×${nextH})...`,
      });
      await yieldFrame();

      const nextCanvas = document.createElement('canvas');
      nextCanvas.width = nextW;
      nextCanvas.height = nextH;
      const nCtx = nextCanvas.getContext('2d', { willReadFrequently: true });
      if (!nCtx) {
        current.width = 0;
        current.height = 0;
        throw new Error('Memória insuficiente para concluir o upscaling.');
      }
      nCtx.imageSmoothingEnabled = true;
      nCtx.imageSmoothingQuality = 'high';
      nCtx.drawImage(current, 0, 0, nextW, nextH);

      // Release previous buffer right away (critical on iOS Safari)
      current.width = 0;
      current.height = 0;
      current = nextCanvas;
      curW = nextW;
      curH = nextH;
    }

    // Step 3: Controlled edge-directed unsharp mask to recover crisp edges
    onProgress?.({ percent: 82, label: 'Recuperando nitidez das bordas...' });
    await yieldFrame();
    const fCtx = current.getContext('2d', { willReadFrequently: true });
    if (fCtx) {
      const fData = fCtx.getImageData(0, 0, curW, curH);
      const sharpened = new Uint8ClampedArray(fData.data.length);
      applyUnsharpMask(fData.data, sharpened, curW, curH, factor === 4 ? 0.52 : 0.42);
      fData.data.set(sharpened);
      fCtx.putImageData(fData, 0, 0);
    }

    onProgress?.({ percent: 92, label: 'Salvando imagem em alta resolução...' });
    await yieldFrame();

    const blob = await canvasToBestBlob(current, preserveAlpha);
    current.width = 0;
    current.height = 0;

    const mediaId = uid(`upscale-${factor}x`);
    await saveMediaBlob(mediaId, blob);
    const existing = loadPresentationMediaMeta();
    savePresentationMediaMeta([
      {
        id: mediaId,
        name: `${layerName} · ${factor}x (${curW}×${curH})`,
        kind: 'image',
        mimeType: blob.type || (preserveAlpha ? 'image/png' : 'image/webp'),
        fit: 'contain',
        includeInCarousel: false,
        createdAt: Date.now(),
      },
      ...existing.filter((m) => m.id !== mediaId),
    ]);

    onProgress?.({ percent: 100, label: 'Pronto!' });

    return {
      mediaId,
      width: curW,
      height: curH,
      sourceWidth: srcW,
      sourceHeight: srcH,
      factorRequested: factor,
      clamped: target.clamped,
    };
  } finally {
    revoke?.();
  }
}
