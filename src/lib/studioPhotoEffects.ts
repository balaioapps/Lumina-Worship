import type { StudioArt, StudioBlendMode, StudioDuotonePresetId } from '../types/studio';

export interface DuotonePreset {
  id: StudioDuotonePresetId;
  label: string;
  /** CSS filter applied to the image beneath the tint (fallback) */
  filter: string;
  /** Dark/shadow hex for true 2-color duotone gradient map */
  shadowColor: string;
  /** Light/highlight hex for true 2-color duotone gradient map */
  highlightColor: string;
  /** Overlay tint color (legacy fallback / custom tint) */
  tintColor: string;
  /** Overlay tint opacity */
  tintOpacity: number;
  /** CSS mix-blend-mode / Canvas globalCompositeOperation */
  blendMode: StudioBlendMode;
  /** Preview swatch gradient */
  swatch: string;
}

export interface DuotoneSuggestion {
  id: string;
  label: string;
  shadowColor: string;
  highlightColor: string;
}

export const DUOTONE_PRESETS: DuotonePreset[] = [
  {
    id: 'none',
    label: 'Original',
    filter: '',
    shadowColor: '#000000',
    highlightColor: '#ffffff',
    tintColor: '',
    tintOpacity: 0,
    blendMode: 'normal',
    swatch: 'linear-gradient(135deg, #334155, #94a3b8)',
  },
  {
    id: 'gold-sepia',
    label: 'Ouro Sépia',
    filter: 'grayscale(1) contrast(1.12) brightness(0.96)',
    shadowColor: '#1e1306',
    highlightColor: '#fbbf24',
    tintColor: '#c98a2e',
    tintOpacity: 0.42,
    blendMode: 'soft-light',
    swatch: 'linear-gradient(135deg, #1e1306, #fbbf24)',
  },
  {
    id: 'midnight-blue',
    label: 'Azul Noite',
    filter: 'grayscale(1) contrast(1.16) brightness(0.88)',
    shadowColor: '#060e24',
    highlightColor: '#60a5fa',
    tintColor: '#1d4ed8',
    tintOpacity: 0.55,
    blendMode: 'multiply',
    swatch: 'linear-gradient(135deg, #060e24, #60a5fa)',
  },
  {
    id: 'emerald-sacred',
    label: 'Esmeralda',
    filter: 'grayscale(1) contrast(1.12) brightness(0.92)',
    shadowColor: '#022c22',
    highlightColor: '#34d399',
    tintColor: '#059669',
    tintOpacity: 0.48,
    blendMode: 'multiply',
    swatch: 'linear-gradient(135deg, #022c22, #34d399)',
  },
  {
    id: 'wine-solemn',
    label: 'Vinho',
    filter: 'grayscale(1) contrast(1.18) brightness(0.9)',
    shadowColor: '#270712',
    highlightColor: '#fb7185',
    tintColor: '#881337',
    tintOpacity: 0.55,
    blendMode: 'multiply',
    swatch: 'linear-gradient(135deg, #270712, #fb7185)',
  },
  {
    id: 'bw-editorial',
    label: 'P&B',
    filter: 'grayscale(1) contrast(1.24) brightness(0.95)',
    shadowColor: '#09090b',
    highlightColor: '#f4f4f5',
    tintColor: '#000000',
    tintOpacity: 0.08,
    blendMode: 'normal',
    swatch: 'linear-gradient(135deg, #09090b, #f4f4f5)',
  },
  {
    id: 'warm-amber',
    label: 'Âmbar',
    filter: 'saturate(0.45) contrast(1.08) brightness(0.95)',
    shadowColor: '#431407',
    highlightColor: '#fdba74',
    tintColor: '#ea580c',
    tintOpacity: 0.28,
    blendMode: 'overlay',
    swatch: 'linear-gradient(135deg, #431407, #fdba74)',
  },
  {
    id: 'violet-worship',
    label: 'Violeta',
    filter: 'grayscale(1) contrast(1.16) brightness(0.9)',
    shadowColor: '#1e1b4b',
    highlightColor: '#c4b5fd',
    tintColor: '#6d28d9',
    tintOpacity: 0.52,
    blendMode: 'multiply',
    swatch: 'linear-gradient(135deg, #1e1b4b, #c4b5fd)',
  },
];

export function getDuotonePreset(id: StudioDuotonePresetId | undefined): DuotonePreset {
  return DUOTONE_PRESETS.find((p) => p.id === id) ?? DUOTONE_PRESETS[0];
}

function normalizeHex(raw: string | undefined): string | null {
  if (!raw) return null;
  const clean = raw.trim().toUpperCase();
  if (!/^#[0-9A-F]{3,6}$/.test(clean)) return null;
  if (clean.length === 4) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
  }
  return clean.slice(0, 7);
}

function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHex(hex) ?? '#000000';
  return [
    parseInt(norm.slice(1, 3), 16),
    parseInt(norm.slice(3, 5), 16),
    parseInt(norm.slice(5, 7), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0').toUpperCase();
  return `#${c(r)}${c(g)}${c(b)}`;
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function darkenHex(hex: string, factor = 0.24): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r * factor, g * factor, b * factor);
}

function lightenHex(hex: string, amount = 0.35): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount);
}

/**
 * Generates harmonious 2-color duotone suggestions derived from the active art/template palette.
 */
export function suggestDuotonePalettesForArt(
  art: Pick<StudioArt, 'accentColor' | 'background' | 'layers'> | null | undefined
): DuotoneSuggestion[] {
  if (!art) {
    return [
      { id: 'def-gold', label: 'Ouro & Noite', shadowColor: '#120D05', highlightColor: '#FBBF24' },
      { id: 'def-blue', label: 'Azul & Luz', shadowColor: '#071329', highlightColor: '#60A5FA' },
      { id: 'def-mono', label: 'P&B', shadowColor: '#09090B', highlightColor: '#F4F4F5' },
    ];
  }

  const candidates: string[] = [];
  const seen = new Set<string>();
  const push = (raw: string | undefined) => {
    const h = normalizeHex(raw);
    if (!h || seen.has(h)) return;
    seen.add(h);
    candidates.push(h);
  };

  push(art.accentColor);
  for (const c of art.background.gradientColors ?? []) push(c);
  push(art.background.solidColor);
  for (const ly of art.layers) {
    if (!ly.visible) continue;
    push(ly.style.textGradient?.[0]);
    push(ly.style.textGradient?.[1]);
    push(ly.style.color);
    push(ly.style.bgColor);
    push(ly.imageRimColor);
  }

  const accent = normalizeHex(art.accentColor) ?? '#3B82F6';
  const sortedByLum = [...candidates].sort((a, b) => luminance(a) - luminance(b));
  const darkest = sortedByLum[0] && luminance(sortedByLum[0]) < 0.35
    ? sortedByLum[0]
    : darkenHex(accent, 0.16);
  const brightest = sortedByLum[sortedByLum.length - 1] && luminance(sortedByLum[sortedByLum.length - 1]) > 0.55
    ? sortedByLum[sortedByLum.length - 1]
    : lightenHex(accent, 0.42);

  // Pick a distinct chromatic secondary if present
  const chromatic = candidates.filter((h) => {
    const [r, g, b] = hexToRgb(h);
    return Math.max(r, g, b) - Math.min(r, g, b) > 35;
  });
  const secondary = chromatic.find((h) => h !== accent) ?? chromatic[0] ?? accent;

  const suggestions: DuotoneSuggestion[] = [
    {
      id: 'tpl-accent',
      label: 'Destaque',
      shadowColor: darkenHex(accent, 0.16),
      highlightColor: luminance(accent) < 0.45 ? lightenHex(accent, 0.45) : accent,
    },
    {
      id: 'tpl-full',
      label: 'Do Modelo',
      shadowColor: darkest,
      highlightColor: brightest,
    },
    {
      id: 'tpl-dual',
      label: 'Contraste',
      shadowColor: darkenHex(secondary, 0.22),
      highlightColor: luminance(accent) > 0.6 ? accent : lightenHex(accent, 0.48),
    },
    {
      id: 'tpl-soft',
      label: 'Invertido',
      shadowColor: darkenHex(accent, 0.28),
      highlightColor: luminance(secondary) > 0.5 ? secondary : lightenHex(secondary, 0.55),
    },
  ];

  // Deduplicate identical shadow/highlight pairs
  const unique: DuotoneSuggestion[] = [];
  const pairSeen = new Set<string>();
  for (const s of suggestions) {
    const key = `${s.shadowColor}_${s.highlightColor}`;
    if (pairSeen.has(key)) continue;
    pairSeen.add(key);
    unique.push(s);
  }
  return unique;
}

export function resolveImageTint(layer: {
  imageDuotone?: StudioDuotonePresetId;
  imageDuotoneShadow?: string;
  imageDuotoneHighlight?: string;
  imageDuotoneIntensity?: number;
  imageTintColor?: string;
  imageTintOpacity?: number;
  imageTintBlend?: StudioBlendMode;
}): {
  filter: string;
  tintColor: string;
  tintOpacity: number;
  blendMode: StudioBlendMode;
  hasDuotone: boolean;
  duotoneShadow: string;
  duotoneHighlight: string;
  duotoneIntensity: number;
} {
  const preset = getDuotonePreset(layer.imageDuotone);
  const isPresetActive = Boolean(layer.imageDuotone && layer.imageDuotone !== 'none');
  const hasCustomDuotoneColors = Boolean(layer.imageDuotoneShadow || layer.imageDuotoneHighlight);
  const rawIntensity =
    typeof layer.imageDuotoneIntensity === 'number'
      ? Math.max(0, Math.min(1, layer.imageDuotoneIntensity))
      : isPresetActive
        ? 1
        : 0;

  const duotoneShadow =
    normalizeHex(layer.imageDuotoneShadow) ??
    (isPresetActive ? preset.shadowColor : '#09090B');
  const duotoneHighlight =
    normalizeHex(layer.imageDuotoneHighlight) ??
    (isPresetActive ? preset.highlightColor : '#FBBF24');

  const hasDuotone = (isPresetActive || hasCustomDuotoneColors) && rawIntensity > 0.005;

  const customTintOpacity = layer.imageTintOpacity ?? 0;
  const hasCustomTint = customTintOpacity > 0 && Boolean(layer.imageTintColor);

  if (hasCustomTint) {
    return {
      filter: '',
      tintColor: layer.imageTintColor ?? preset.tintColor,
      tintOpacity: Math.max(0, Math.min(1, customTintOpacity)),
      blendMode: layer.imageTintBlend ?? (preset.blendMode !== 'normal' ? preset.blendMode : 'multiply'),
      hasDuotone,
      duotoneShadow,
      duotoneHighlight,
      duotoneIntensity: rawIntensity,
    };
  }

  return {
    filter: hasDuotone ? '' : preset.filter,
    tintColor: hasDuotone ? '' : preset.tintColor,
    tintOpacity: hasDuotone ? 0 : preset.tintOpacity,
    blendMode: preset.blendMode,
    hasDuotone,
    duotoneShadow,
    duotoneHighlight,
    duotoneIntensity: rawIntensity,
  };
}

// ─── True 2-Color Duotone Canvas Cache (alpha-preserving, instant opacity blend) ───

const duotoneUrlCache = new Map<string, string>();
const duotoneCanvasCache = new Map<string, HTMLCanvasElement>();
const MAX_CACHE_ENTRIES = 28;

function trimMap<K, V>(map: Map<K, V>) {
  if (map.size > MAX_CACHE_ENTRIES) {
    const first = map.keys().next().value;
    if (first !== undefined) {
      const evicted = map.get(first);
      if (typeof HTMLCanvasElement !== 'undefined' && evicted instanceof HTMLCanvasElement) {
        evicted.width = 0;
        evicted.height = 0;
      }
      map.delete(first);
    }
  }
}

export function buildDuotoneCacheKey(
  src: string,
  shadowHex: string,
  highlightHex: string,
  maxDim = 920
): string {
  return `${src}|${normalizeHex(shadowHex) ?? '#000000'}|${normalizeHex(highlightHex) ?? '#FFFFFF'}|${maxDim}`;
}

export function getCachedDuotoneDataUrl(key: string): string | null {
  return duotoneUrlCache.get(key) ?? null;
}

function renderDuotonePixels(
  src: HTMLImageElement | HTMLCanvasElement,
  shadowHex: string,
  highlightHex: string,
  maxDim = 920
): HTMLCanvasElement | null {
  const natW = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const natH = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  if (natW < 1 || natH < 1) return null;

  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const w = Math.max(1, Math.round(natW * scale));
  const h = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  try {
    ctx.drawImage(src, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    const [sr, sg, sb] = hexToRgb(shadowHex);
    const [hr, hg, hb] = hexToRgb(highlightHex);
    const dr = hr - sr;
    const dg = hg - sg;
    const db = hb - sb;

    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a === 0) continue;
      // Perceptual luminance with subtle S-curve contrast for crisp duotone separation
      const rawL = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
      const t = Math.max(0, Math.min(1, (rawL - 0.04) / 0.92));
      d[i] = Math.round(sr + dr * t);
      d[i + 1] = Math.round(sg + dg * t);
      d[i + 2] = Math.round(sb + db * t);
    }
    ctx.putImageData(imgData, 0, 0);
    return canvas;
  } catch {
    return null;
  }
}

export function ensureDuotoneCanvas(
  src: HTMLImageElement | HTMLCanvasElement,
  key: string,
  shadowHex: string,
  highlightHex: string,
  maxDim = 1400
): HTMLCanvasElement | null {
  const cached = duotoneCanvasCache.get(key);
  if (cached) return cached;
  const canvas = renderDuotonePixels(src, shadowHex, highlightHex, maxDim);
  if (!canvas) return null;
  duotoneCanvasCache.set(key, canvas);
  trimMap(duotoneCanvasCache);
  return canvas;
}

export async function requestDuotoneDataUrl(
  srcUrl: string,
  shadowHex: string,
  highlightHex: string,
  maxDim = 920
): Promise<string | null> {
  const key = buildDuotoneCacheKey(srcUrl, shadowHex, highlightHex, maxDim);
  const hit = duotoneUrlCache.get(key);
  if (hit) return hit;

  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.decoding = 'async';
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = srcUrl;
  });
  if (!img) return null;

  const canvas = renderDuotonePixels(img, shadowHex, highlightHex, maxDim);
  if (!canvas) return null;

  try {
    const url = canvas.toDataURL('image/png');
    duotoneUrlCache.set(key, url);
    trimMap(duotoneUrlCache);
    return url;
  } catch {
    return null;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

// ─── Native Alpha / Transparency Detection Cache (for PNG, WebP, SVG & cutouts) ───

const urlAlphaCache = new Map<string, boolean>();
const MAX_ALPHA_CACHE = 64;

function trimAlphaCache() {
  if (urlAlphaCache.size > MAX_ALPHA_CACHE) {
    const first = urlAlphaCache.keys().next().value;
    if (first !== undefined) urlAlphaCache.delete(first);
  }
}

function isDefinitelyOpaqueUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.startsWith('data:image/jpeg') ||
    lower.startsWith('data:image/jpg') ||
    /\.jpe?g(?:[?#]|$)/i.test(lower)
  );
}

/**
 * Synchronous alpha scan on a tiny 64×64 offscreen canvas.
 * Detects whether an image or canvas contains any transparent/semi-transparent pixels.
 */
export function hasCanvasOrImageTransparency(
  src: HTMLImageElement | HTMLCanvasElement,
  cacheKey?: string
): boolean {
  const key =
    cacheKey ||
    (src instanceof HTMLImageElement ? src.currentSrc || src.src : '');
  if (key) {
    const hit = urlAlphaCache.get(key);
    if (hit !== undefined) return hit;
    if (isDefinitelyOpaqueUrl(key)) {
      urlAlphaCache.set(key, false);
      trimAlphaCache();
      return false;
    }
  }

  const natW = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
  const natH = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
  if (natW < 1 || natH < 1) return false;

  const sampleW = Math.min(64, Math.max(1, natW));
  const sampleH = Math.min(64, Math.max(1, natH));
  const c = document.createElement('canvas');
  c.width = sampleW;
  c.height = sampleH;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;

  try {
    ctx.drawImage(src, 0, 0, sampleW, sampleH);
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
    let foundAlpha = false;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 248) {
        foundAlpha = true;
        break;
      }
    }
    if (key) {
      urlAlphaCache.set(key, foundAlpha);
      trimAlphaCache();
    }
    return foundAlpha;
  } catch {
    return false;
  } finally {
    c.width = 0;
    c.height = 0;
  }
}

export function getCachedUrlTransparency(url: string | null | undefined): boolean | undefined {
  if (!url) return false;
  if (urlAlphaCache.has(url)) return urlAlphaCache.get(url);
  if (isDefinitelyOpaqueUrl(url)) {
    urlAlphaCache.set(url, false);
    return false;
  }
  return undefined;
}

export async function detectImageUrlTransparency(url: string): Promise<boolean> {
  if (!url) return false;
  const cached = getCachedUrlTransparency(url);
  if (cached !== undefined) return cached;

  const img = await new Promise<HTMLImageElement | null>((resolve) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.decoding = 'async';
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = url;
  });
  if (!img) return false;
  return hasCanvasOrImageTransparency(img, url);
}

