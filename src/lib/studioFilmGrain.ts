/**
 * 100% Offline Procedural Film Grain Tile (128x128 monochromatic fine noise)
 * and asymmetric cloud/smoke atmosphere generator for cinema-grade flyers.
 * Generated once on an offscreen canvas and cached in memory — zero external URLs.
 */

let cachedGrainDataUrl: string | null = null;
let cachedGrainCanvas: HTMLCanvasElement | null = null;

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

export function getFilmGrainCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedGrainCanvas) return cachedGrainCanvas;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const rng = mulberry32(133742);

  for (let i = 0; i < data.length; i += 4) {
    // Organic centered bell-ish grain distribution around mid-gray (128) for clean overlay/soft-light
    const n1 = rng();
    const n2 = rng();
    const g = (n1 + n2) * 0.5;
    const v = Math.max(0, Math.min(255, Math.round(128 + (g - 0.5) * 195)));
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }

  ctx.putImageData(img, 0, 0);
  cachedGrainCanvas = canvas;
  return canvas;
}

export function getFilmGrainTileDataUrl(): string | null {
  if (cachedGrainDataUrl) return cachedGrainDataUrl;
  const canvas = getFilmGrainCanvas();
  if (!canvas) return null;
  try {
    cachedGrainDataUrl = canvas.toDataURL('image/png');
    return cachedGrainDataUrl;
  } catch {
    return null;
  }
}

/**
 * Generates an organic multi-lobe cloud/smoke CSS background string from 3-4 palette colors
 * so backgrounds have cinematic depth, irregular pockets of light/shadow, and zero plastic banding.
 */
export function buildAsymmetricSmokeCss(
  colors: [string, string, string?, string?],
  style: 'linear' | 'radial' | 'conic' = 'radial',
  angle = 180
): string {
  const c0 = colors[0] || '#0a0404';
  const c1 = colors[1] || c0;
  const c2 = colors[2] || c0;
  const c3 = colors[3] || c2;

  const lobes = [
    `radial-gradient(ellipse 68% 52% at 24% 34%, ${c0} 0%, transparent 72%)`,
    `radial-gradient(ellipse 58% 64% at 78% 26%, ${c1} 0%, transparent 70%)`,
    `radial-gradient(ellipse 76% 48% at 58% 62%, ${c0} 0%, transparent 74%)`,
    `radial-gradient(ellipse 52% 44% at 14% 78%, ${c1} 0%, transparent 68%)`,
    `radial-gradient(ellipse 46% 52% at 88% 72%, ${c3} 0%, transparent 70%)`,
  ];

  const base =
    style === 'radial'
      ? `radial-gradient(ellipse 96% 86% at 50% 42%, ${c1} 0%, ${c2} 56%, ${c3} 100%)`
      : style === 'conic'
        ? `conic-gradient(from ${angle}deg at 50% 46%, ${c2}, ${c0}, ${c1}, ${c3}, ${c2})`
        : `linear-gradient(${angle}deg, ${c0} 0%, ${c1} 48%, ${c2} 100%)`;

  return `${lobes.join(', ')}, ${base}`;
}

/**
 * 100% Offline Procedural 4-Octave Fractal Brownian Motion (fBm) Organic Smoke / Mist
 * Cached per color + seed on an offscreen canvas (256x256) with soft elliptical edge feathering
 * so clouds billow naturally without visible circle outlines or tile seams.
 */
const smokeCanvasCache = new Map<string, HTMLCanvasElement>();
const smokeDataUrlCache = new Map<string, string>();

function parseColorRgb(raw: string): [number, number, number] {
  const clean = raw.trim().replace('#', '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return [220, 228, 240];
}

function hash2d(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise2d(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2d(ix, iy, seed);
  const b = hash2d(ix + 1, iy, seed);
  const c = hash2d(ix, iy + 1, seed);
  const d = hash2d(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm4(x: number, y: number, seed: number): number {
  let val = 0;
  let amp = 0.52;
  let freq = 1;
  let norm = 0;
  for (let o = 0; o < 4; o++) {
    val += smoothNoise2d(x * freq, y * freq, seed + o * 17) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return val / norm;
}

export function getOrganicSmokeCanvas(colorHex = '#ffffff', seed = 101): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${colorHex.toLowerCase()}|${seed}`;
  const cached = smokeCanvasCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const [cr, cg, cb] = parseColorRgb(colorHex);

  for (let py = 0; py < size; py++) {
    const ny = py / (size - 1);
    const dy = (ny - 0.54) / 0.46;
    for (let px = 0; px < size; px++) {
      const nx = px / (size - 1);
      const dx = (nx - 0.5) / 0.5;
      const distSq = dx * dx + dy * dy;
      if (distSq >= 1) {
        continue;
      }

      // Soft radial feather mask fading to zero at borders
      const mask = Math.pow(Math.max(0, 1 - distSq), 1.65);

      // Slight domain warp for billowing organic wisps
      const wx = fbm4(nx * 2.8, ny * 2.8, seed + 3);
      const wy = fbm4(nx * 2.8 + 4.2, ny * 2.8 + 1.9, seed + 9);
      const n = fbm4(nx * 3.6 + wx * 0.85, ny * 3.1 + wy * 0.72, seed);

      // Contrast curve creates dark pockets & luminous wispy tendrils
      const wisp = Math.max(0, Math.min(1, (n - 0.24) / 0.68));
      const alpha = Math.pow(wisp, 1.35) * mask;

      const idx = (py * size + px) * 4;
      // Gently brighten core tendrils toward warm/clean white for atmospheric scattering
      const lift = alpha * 0.24;
      data[idx] = Math.min(255, Math.round(cr + (255 - cr) * lift));
      data[idx + 1] = Math.min(255, Math.round(cg + (255 - cg) * lift));
      data[idx + 2] = Math.min(255, Math.round(cb + (255 - cb) * lift));
      data[idx + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  if (smokeCanvasCache.size > 24) {
    const firstKey = smokeCanvasCache.keys().next().value;
    if (firstKey) {
      const evicted = smokeCanvasCache.get(firstKey);
      if (evicted) {
        evicted.width = 0;
        evicted.height = 0;
      }
      smokeCanvasCache.delete(firstKey);
    }
  }
  smokeCanvasCache.set(key, canvas);
  return canvas;
}

export function getOrganicSmokeDataUrl(colorHex = '#ffffff', seed = 101): string | null {
  const key = `${colorHex.toLowerCase()}|${seed}`;
  const cached = smokeDataUrlCache.get(key);
  if (cached) return cached;
  const canvas = getOrganicSmokeCanvas(colorHex, seed);
  if (!canvas) return null;
  try {
    const url = canvas.toDataURL('image/png');
    if (smokeDataUrlCache.size > 24) {
      const firstKey = smokeDataUrlCache.keys().next().value;
      if (firstKey) smokeDataUrlCache.delete(firstKey);
    }
    smokeDataUrlCache.set(key, url);
    return url;
  } catch {
    return null;
  }
}

