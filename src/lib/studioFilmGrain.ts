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
