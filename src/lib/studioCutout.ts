/**
 * Motor 100% Offline de Recorte de Retrato & Remoção Suave de Fundo.
 *
 * Opera integralmente no navegador (sem API externa / internet), usando:
 *  - Amostragem inteligente do perímetro (topo e laterais, preservando o busto na base)
 *  - Flood-fill com barreira de gradiente local para não invadir ternos ou cabelos
 *  - Modos dedicados para fundo uniforme ('auto-edge'), palco escuro ('dark-stage')
 *    e estúdio claro ('light-studio')
 *  - Suavização alfa nas bordas (feather) e descontaminação cromática sutil
 */

export type StudioCutoutMode = 'auto-edge' | 'dark-stage' | 'light-studio' | 'chroma';

export interface StudioCutoutOptions {
  mode?: StudioCutoutMode;
  /** 8..85 (padrão 28) */
  tolerance?: number;
  /** 0..6 (padrão 2) */
  softness?: number;
  /** Hex color targeted by 'chroma' mode (ex.: #FFFFFF ou #00B140) */
  color?: string;
  /** Resolução máxima no maior eixo (ex.: 760 para palco ao vivo, 1600 para exportação) */
  maxDim?: number;
}

const MAX_CACHE_ENTRIES = 64;
const dataUrlCache = new Map<string, string>();
const canvasCache = new Map<string, HTMLCanvasElement>();
const inflightPromises = new Map<string, Promise<string>>();

function trimCache<V>(map: Map<string, V>) {
  while (map.size >= MAX_CACHE_ENTRIES) {
    const oldest = map.keys().next().value;
    if (!oldest) break;
    const evicted = map.get(oldest);
    if (typeof HTMLCanvasElement !== 'undefined' && evicted instanceof HTMLCanvasElement) {
      evicted.width = 0;
      evicted.height = 0;
    }
    map.delete(oldest);
  }
}

function parseHexRgb(hex: string | undefined): [number, number, number] {
  const clean = (hex ?? '#FFFFFF').replace('#', '').trim();
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return [255, 255, 255];
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

export function buildCutoutCacheKey(src: string, opts: StudioCutoutOptions = {}): string {
  const mode = opts.mode ?? 'auto-edge';
  const tol = Math.round(opts.tolerance ?? 28);
  const soft = Math.round((opts.softness ?? 2) * 10) / 10;
  const col = mode === 'chroma' ? (opts.color ?? '#FFFFFF').toUpperCase() : '';
  const dim = opts.maxDim ?? 760;
  return `${src}|${mode}|${tol}|${soft}|${col}|${dim}`;
}

function colorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  // Perceptual weighted Euclidean distance scaled roughly 0..255
  return Math.sqrt(0.299 * dr * dr + 0.587 * dg * dg + 0.114 * db * db);
}

export function renderCutoutCanvasFromImage(
  img: HTMLImageElement,
  opts: StudioCutoutOptions = {}
): HTMLCanvasElement {
  const mode: StudioCutoutMode = opts.mode ?? 'auto-edge';
  const tolerance = Math.max(6, Math.min(90, opts.tolerance ?? 28));
  const softness = Math.max(0, Math.min(6, opts.softness ?? 2));
  const maxDim = Math.max(120, Math.min(2048, opts.maxDim ?? 760));

  const natW = Math.max(1, img.naturalWidth || img.width || 1);
  const natH = Math.max(1, img.naturalHeight || img.height || 1);
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return canvas;

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;

  // Alpha mask 0..255 (255 = foreground kept, 0 = background removed)
  const alpha = new Uint8ClampedArray(total);
  alpha.fill(255);

  if (mode === 'dark-stage') {
    const low = tolerance * 1.45;
    const high = low + 18 + softness * 10;
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      const origA = data[p + 3];
      if (origA === 0) {
        alpha[i] = 0;
        continue;
      }
      const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
      if (lum <= low) {
        alpha[i] = 0;
      } else if (lum < high) {
        alpha[i] = Math.round(((lum - low) / (high - low)) * origA);
      } else {
        alpha[i] = origA;
      }
    }
  } else if (mode === 'light-studio') {
    const high = 255 - tolerance * 1.35;
    const low = high - 22 - softness * 10;
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      const origA = data[p + 3];
      if (origA === 0) {
        alpha[i] = 0;
        continue;
      }
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (sat < 0.24 && lum >= high) {
        alpha[i] = 0;
      } else if (sat < 0.28 && lum > low) {
        alpha[i] = Math.round((1 - (lum - low) / (high - low)) * origA);
      } else {
        alpha[i] = origA;
      }
    }
  } else if (mode === 'chroma') {
    const [tr, tg, tb] = parseHexRgb(opts.color);
    const hard = tolerance * 1.45;
    const featherSpan = 12 + softness * 9;
    const softMax = hard + featherSpan;
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      const origA = data[p + 3];
      if (origA === 0) {
        alpha[i] = 0;
        continue;
      }
      const dist = colorDist(data[p], data[p + 1], data[p + 2], tr, tg, tb);
      if (dist <= hard) {
        alpha[i] = 0;
      } else if (dist < softMax) {
        const keep = (dist - hard) / featherSpan;
        alpha[i] = Math.round(keep * origA);
        // Subtle color decontamination on fringe pixels to eliminate halos
        const spill = (1 - keep) * 0.45;
        data[p] = Math.max(0, Math.min(255, Math.round((data[p] - tr * spill) / Math.max(0.35, 1 - spill))));
        data[p + 1] = Math.max(0, Math.min(255, Math.round((data[p + 1] - tg * spill) / Math.max(0.35, 1 - spill))));
        data[p + 2] = Math.max(0, Math.min(255, Math.round((data[p + 2] - tb * spill) / Math.max(0.35, 1 - spill))));
      } else {
        alpha[i] = origA;
      }
    }
  } else {
    // 'auto-edge': Perimeter-sampled flood-fill with gradient barrier
    // Collect reference colors along top & upper-left/right borders
    const samples: Array<[number, number, number]> = [];
    const stepX = Math.max(1, Math.floor(w / 28));
    const stepY = Math.max(1, Math.floor(h / 28));
    for (let x = 0; x < w; x += stepX) {
      const p = x * 4;
      samples.push([data[p], data[p + 1], data[p + 2]]);
    }
    for (let y = 0; y < Math.floor(h * 0.72); y += stepY) {
      const pL = (y * w) * 4;
      const pR = (y * w + (w - 1)) * 4;
      samples.push([data[pL], data[pL + 1], data[pL + 2]]);
      samples.push([data[pR], data[pR + 1], data[pR + 2]]);
    }

    // Reduce samples into up to 4 representative clusters
    const clusters: Array<[number, number, number]> = [];
    for (const s of samples) {
      const near = clusters.some((c) => colorDist(s[0], s[1], s[2], c[0], c[1], c[2]) < 16);
      if (!near) {
        clusters.push(s);
        if (clusters.length >= 6) break;
      }
    }

    const minClusterDist = (r: number, g: number, b: number) => {
      let best = 999;
      for (let k = 0; k < clusters.length; k++) {
        const c = clusters[k];
        const d = colorDist(r, g, b, c[0], c[1], c[2]);
        if (d < best) best = d;
      }
      return best;
    };

    const visited = new Uint8Array(total);
    const bgMask = new Uint8Array(total);
    const queue = new Int32Array(total);
    let qHead = 0;
    let qTail = 0;

    const trySeed = (idx: number) => {
      if (visited[idx]) return;
      const p = idx * 4;
      if (data[p + 3] < 24 || minClusterDist(data[p], data[p + 1], data[p + 2]) <= tolerance * 1.1) {
        visited[idx] = 1;
        bgMask[idx] = 1;
        queue[qTail++] = idx;
      }
    };

    // Seed top row, left column, right column, and bottom outer corners (skipping torso center!)
    for (let x = 0; x < w; x++) {
      trySeed(x);
      if (x < w * 0.14 || x > w * 0.86) {
        trySeed((h - 1) * w + x);
      }
    }
    for (let y = 0; y < h; y++) {
      trySeed(y * w);
      trySeed(y * w + (w - 1));
    }

    const localThreshold = Math.max(8, tolerance * 0.62);
    const globalThreshold = tolerance * 1.15;

    while (qHead < qTail) {
      const idx = queue[qHead++];
      const x = idx % w;
      const y = (idx - x) / w;
      const p = idx * 4;
      const cr = data[p];
      const cg = data[p + 1];
      const cb = data[p + 2];

      const pushNeighbor = (nIdx: number) => {
        if (visited[nIdx]) return;
        const np = nIdx * 4;
        if (data[np + 3] < 24) {
          visited[nIdx] = 1;
          bgMask[nIdx] = 1;
          queue[qTail++] = nIdx;
          return;
        }
        const nr = data[np];
        const ng = data[np + 1];
        const nb = data[np + 2];
        const gDist = minClusterDist(nr, ng, nb);
        const lDist = colorDist(cr, cg, cb, nr, ng, nb);
        if (gDist <= globalThreshold && lDist <= localThreshold) {
          visited[nIdx] = 1;
          bgMask[nIdx] = 1;
          queue[qTail++] = nIdx;
        }
      };

      if (x > 0) pushNeighbor(idx - 1);
      if (x < w - 1) pushNeighbor(idx + 1);
      if (y > 0) pushNeighbor(idx - w);
      if (y < h - 1) pushNeighbor(idx + w);
    }

    // Also remove tight enclosed background gaps (e.g. inside arms/letters/logos)
    const innerHoleThresh = tolerance >= 18 ? tolerance * 0.56 : 0;
    for (let i = 0; i < total; i++) {
      if (bgMask[i]) {
        alpha[i] = 0;
        continue;
      }
      const p = i * 4;
      const origA = data[p + 3];
      if (origA === 0) {
        alpha[i] = 0;
        continue;
      }
      if (innerHoleThresh > 0) {
        const gd = minClusterDist(data[p], data[p + 1], data[p + 2]);
        if (gd <= innerHoleThresh) {
          alpha[i] = 0;
          continue;
        }
      }
      alpha[i] = origA;
    }
  }

  // Edge feather pass (box blur only along foreground/background transitions)
  const passes = Math.max(0, Math.min(4, Math.round(softness)));
  let srcAlpha: Uint8ClampedArray = alpha;
  for (let pass = 0; pass < passes; pass++) {
    const nextAlpha = new Uint8ClampedArray(srcAlpha);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const cur = srcAlpha[idx];
        const n1 = srcAlpha[idx - 1];
        const n2 = srcAlpha[idx + 1];
        const n3 = srcAlpha[idx - w];
        const n4 = srcAlpha[idx + w];
        // Smooth only transition boundary pixels so interior stays razor sharp
        if (cur !== n1 || cur !== n2 || cur !== n3 || cur !== n4) {
          const sum =
            cur * 2 +
            n1 +
            n2 +
            n3 +
            n4 +
            srcAlpha[idx - w - 1] +
            srcAlpha[idx - w + 1] +
            srcAlpha[idx + w - 1] +
            srcAlpha[idx + w + 1];
          nextAlpha[idx] = Math.round(sum / 10);
        }
      }
    }
    srcAlpha = nextAlpha;
  }

  for (let i = 0; i < total; i++) {
    const a = srcAlpha[i];
    data[i * 4 + 3] = a;
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

/**
 * Retrieves a cached cutout canvas synchronously if ready (used by 2D Canvas exporter).
 */
export function getCachedCutoutCanvas(key: string): HTMLCanvasElement | null {
  return canvasCache.get(key) ?? null;
}

/**
 * Computes and caches a cutout canvas synchronously from an already-loaded HTMLImageElement.
 */
export function ensureCutoutCanvas(
  img: HTMLImageElement,
  key: string,
  opts: StudioCutoutOptions = {}
): HTMLCanvasElement {
  const existing = canvasCache.get(key);
  if (existing) return existing;
  const result = renderCutoutCanvasFromImage(img, opts);
  trimCache(canvasCache);
  canvasCache.set(key, result);
  return result;
}

/**
 * Retrieves cached PNG data URL for live DOM preview, or generates it asynchronously once.
 */
export function getCachedCutoutDataUrl(key: string): string | null {
  return dataUrlCache.get(key) ?? null;
}

export async function requestCutoutDataUrl(
  src: string,
  opts: StudioCutoutOptions = {}
): Promise<string> {
  const key = buildCutoutCacheKey(src, opts);
  const hit = dataUrlCache.get(key);
  if (hit) return hit;

  const inflight = inflightPromises.get(key);
  if (inflight) return inflight;

  const promise = new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = ensureCutoutCanvas(img, key, opts);
        const url = canvas.toDataURL('image/png');
        trimCache(dataUrlCache);
        dataUrlCache.set(key, url);
        resolve(url);
      } catch (err) {
        reject(err);
      } finally {
        inflightPromises.delete(key);
      }
    };
    img.onerror = () => {
      inflightPromises.delete(key);
      reject(new Error('Falha ao carregar imagem para recorte offline.'));
    };
    img.src = src;
  });

  inflightPromises.set(key, promise);
  return promise;
}

export async function exportCutoutPngFile(
  src: string,
  filenameBase: string,
  opts: StudioCutoutOptions = {}
): Promise<File> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Não foi possível abrir a foto para recorte.'));
    el.src = src;
  });
  const canvas = renderCutoutCanvasFromImage(img, {
    ...opts,
    maxDim: opts.maxDim ?? 1600,
  });
  try {
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Falha ao gerar PNG recortado.'))),
        'image/png'
      );
    });
    const cleanName = filenameBase.replace(/\.[^.]+$/, '') || 'retrato';
    return new File([blob], `${cleanName}-recorte.png`, { type: 'image/png' });
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
