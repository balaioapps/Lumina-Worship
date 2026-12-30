import type { StudioLayer } from '../types/studio';

export const DRAG_DEADZONE_PX = 6;
export const TAP_CYCLE_RADIUS_PX = 28;
export const TAP_CYCLE_DOUBLE_MS = 380;

export interface TapCycleState {
  clientX: number;
  clientY: number;
  stackIds: string[];
  index: number;
  ts: number;
}

export interface ClampedLayerBoxPct {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  isClipped: boolean;
}

const ATMOSPHERIC_OVERLAY_NAME_RE =
  /(^|[\s\-_()])(sombra|vinheta|vignette|ajuste|luz|light|flare|brilho|glow|base|degrade|degradê|smoke|fumaca|fumaça|poeira|dust|bokeh|overlay|grain|granulado|ruido|ruído|textura|cimento|efeito|fx)($|[\s\-_()\d])/i;

/**
 * Returns true when a layer acts as an atmospheric/visual overlay (light leak, flare,
 * vignette, full-frame color grading, locked layer) that should pass canvas taps through
 * to real subjects and text underneath unless the user explicitly selects it via Layers.
 */
export function isCanvasPassthroughOverlay(layer: StudioLayer): boolean {
  if (layer.locked) return true;
  if (layer.kind === 'effect') return true;
  if (layer.kind !== 'image') return false;
  if (layer.psdTextData) return false;

  const blend = layer.style.blendMode ?? 'normal';
  if (blend !== 'normal') return true;

  // Full-canvas non-text overlay (vignettes, color adjustments, dust/grain textures)
  if (layer.width >= 90 && layer.height >= 90) return true;

  // Large named shadow / glow / fog / base fade overlays
  if (layer.width >= 48 && layer.height >= 32 && ATMOSPHERIC_OVERLAY_NAME_RE.test(layer.name)) {
    return true;
  }

  return false;
}

/**
 * Checks whether a normalized stage point (0..100, 0..100) lands inside a layer's
 * bounding box, accounting for rotation in isotropic aspect space.
 */
export function isPointInLayerPct(
  layer: StudioLayer,
  xPct: number,
  yPct: number,
  stageRatio: number,
  hitPadPct = 0.8
): boolean {
  const safeRatio = Number.isFinite(stageRatio) && stageRatio > 0.05 ? stageRatio : 1;
  const cx = layer.x + layer.width / 2;
  const cy = layer.y + layer.height / 2;

  // Convert delta to isotropic units relative to stage height so rotation math stays exact
  let dx = (xPct - cx) * safeRatio;
  let dy = yPct - cy;

  const rotDeg = layer.rotation || 0;
  if (rotDeg !== 0) {
    const rad = (-rotDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rx = dx * cos - dy * sin;
    const ry = dx * sin + dy * cos;
    dx = rx;
    dy = ry;
  }

  const halfW = (Math.max(4, layer.width) / 2 + hitPadPct) * safeRatio;
  const halfH = Math.max(4, layer.height) / 2 + hitPadPct;

  return Math.abs(dx) <= halfW && Math.abs(dy) <= halfH;
}

interface CachedAlphaGrid {
  src: string;
  w: number;
  h: number;
  alpha: Uint8Array;
}

const imageAlphaCache = new WeakMap<HTMLImageElement, CachedAlphaGrid>();
const MAX_ALPHA_GRID = 96;

function getAlphaGrid(img: HTMLImageElement): CachedAlphaGrid | null {
  if (!img.complete || img.naturalWidth < 2 || img.naturalHeight < 2) return null;
  const src = img.currentSrc || img.src || '';
  const cached = imageAlphaCache.get(img);
  if (cached && cached.src === src) return cached;

  const maxSide = Math.max(img.naturalWidth, img.naturalHeight);
  const scale = Math.min(1, MAX_ALPHA_GRID / maxSide);
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  let canvas: HTMLCanvasElement | null = null;
  try {
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const alpha = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      alpha[i] = data[i * 4 + 3];
    }
    const entry: CachedAlphaGrid = { src, w, h, alpha };
    imageAlphaCache.set(img, entry);
    return entry;
  } catch {
    // Tainted cross-origin image: fall back gracefully to bounding-box hit test
    return null;
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}

/**
 * Samples an image layer's rendered alpha (0..255) at a normalized stage point.
 * Returns null if the image isn't loaded or is cross-origin tainted (treat as hittable).
 */
function sampleImageLayerAlphaAtPoint(
  layer: StudioLayer,
  xPct: number,
  yPct: number,
  stageRatio: number,
  stageElement: HTMLElement | null
): number | null {
  if (!stageElement || layer.kind !== 'image') return null;
  const escapedId =
    typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
      ? CSS.escape(layer.id)
      : layer.id.replace(/["\\]/g, '\\$&');
  const layerEl = stageElement.querySelector(`[data-layer-id="${escapedId}"]`);
  const img = layerEl?.querySelector('img') as HTMLImageElement | null;
  if (!img) return null;
  const grid = getAlphaGrid(img);
  if (!grid) return null;

  const safeRatio = Number.isFinite(stageRatio) && stageRatio > 0.05 ? stageRatio : 1;
  const cx = layer.x + layer.width / 2;
  const cy = layer.y + layer.height / 2;
  let dx = (xPct - cx) * safeRatio;
  let dy = yPct - cy;

  const rotDeg = layer.rotation || 0;
  if (rotDeg !== 0) {
    const rad = (-rotDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rx = dx * cos - dy * sin;
    const ry = dx * sin + dy * cos;
    dx = rx;
    dy = ry;
  }

  const lw = Math.max(0.5, layer.width);
  const lh = Math.max(0.5, layer.height);
  // Local box coordinates 0..1
  let u = dx / (lw * safeRatio) + 0.5;
  let v = dy / lh + 0.5;
  if (u < 0 || u > 1 || v < 0 || v > 1) return 0;

  if (layer.flipX) u = 1 - u;
  if (layer.flipY) v = 1 - v;

  // Apply image scale/pan framing
  const imgScale = Math.max(1, Math.min(2.5, layer.imageScale ?? 1));
  const posX = Math.max(0, Math.min(100, layer.imagePosX ?? 50)) / 100;
  const posY = Math.max(0, Math.min(100, layer.imagePosY ?? 50)) / 100;
  u = (u - posX) / imgScale + posX;
  v = (v - posY) / imgScale + posY;

  // Account for object-fit: contain vs cover
  const boxRatio = (lw * safeRatio) / lh;
  const imgRatio = grid.w / Math.max(1, grid.h);
  const fit = layer.style.mediaFit ?? 'cover';

  if (fit === 'contain') {
    if (imgRatio > boxRatio) {
      const renderedH = boxRatio / imgRatio;
      const offsetY = (1 - renderedH) * posY;
      v = (v - offsetY) / renderedH;
    } else {
      const renderedW = imgRatio / boxRatio;
      const offsetX = (1 - renderedW) * posX;
      u = (u - offsetX) / renderedW;
    }
  } else {
    if (imgRatio > boxRatio) {
      const cropW = boxRatio / imgRatio;
      u = posX * (1 - cropW) + u * cropW;
    } else {
      const cropH = imgRatio / boxRatio;
      v = posY * (1 - cropH) + v * cropH;
    }
  }

  if (u < 0 || u > 1 || v < 0 || v > 1) return 0;

  const gx = Math.min(grid.w - 1, Math.max(0, Math.round(u * (grid.w - 1))));
  const gy = Math.min(grid.h - 1, Math.max(0, Math.round(v * (grid.h - 1))));

  // Sample 3×3 neighborhood so thin script text strokes stay effortlessly tappable!
  let maxAlpha = 0;
  for (let oy = -1; oy <= 1; oy++) {
    const yy = gy + oy;
    if (yy < 0 || yy >= grid.h) continue;
    for (let ox = -1; ox <= 1; ox++) {
      const xx = gx + ox;
      if (xx < 0 || xx >= grid.w) continue;
      const a = grid.alpha[yy * grid.w + xx];
      if (a > maxAlpha) maxAlpha = a;
    }
  }
  return maxAlpha;
}

/**
 * Returns all selectable (visible, unlocked) layers under a normalized stage point,
 * ordered topmost (highest zIndex) first. When `stageElement` is provided, skips
 * fully transparent pixels on image layers so flares/smoke/cutout padding never steal taps!
 */
export function getSelectableLayersAtPoint(
  layers: StudioLayer[],
  xPct: number,
  yPct: number,
  stageRatio: number,
  stageElement?: HTMLElement | null
): StudioLayer[] {
  const candidates = [...layers]
    .filter((l) => l.visible && !l.locked)
    .sort((a, b) => b.zIndex - a.zIndex)
    .filter((l) => isPointInLayerPct(l, xPct, yPct, stageRatio, l.kind === 'text' ? 1.6 : 0.8));

  if (!stageElement || candidates.length === 0) return candidates;

  // Keep layers that are non-image OR have visible opaque pixels under the tap point
  const opaqueHits = candidates.filter((l) => {
    if (l.kind !== 'image') return true;
    const a = sampleImageLayerAlphaAtPoint(l, xPct, yPct, stageRatio, stageElement);
    return a === null || a >= 22;
  });

  // Return opaque hits first; if user tapped pure transparent space, fall back to none
  return opaqueHits;
}

export function isSameTapSpot(
  prev: { clientX: number; clientY: number } | null | undefined,
  clientX: number,
  clientY: number,
  radiusPx = TAP_CYCLE_RADIUS_PX
): boolean {
  if (!prev) return false;
  return Math.hypot(clientX - prev.clientX, clientY - prev.clientY) <= radiusPx;
}

export function getNormalizedStagePoint(
  rect: DOMRect,
  clientX: number,
  clientY: number
): { xPct: number; yPct: number } {
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  return {
    xPct: ((clientX - rect.left) / w) * 100,
    yPct: ((clientY - rect.top) / h) * 100,
  };
}

/**
 * Intersects a layer's bounding box with the visible [0..100] canvas area so resize
 * and rotate handles remain reachable on oversized PSD layers (e.g. w: 134%).
 */
export function getClampedLayerBoxPct(layer: StudioLayer): ClampedLayerBoxPct {
  const rawLeft = layer.x;
  const rawTop = layer.y;
  const rawRight = layer.x + layer.width;
  const rawBottom = layer.y + layer.height;

  const left = Math.max(0.5, Math.min(96, rawLeft));
  const top = Math.max(0.5, Math.min(96, rawTop));
  const right = Math.max(left + 3.5, Math.min(99.5, rawRight));
  const bottom = Math.max(top + 3.5, Math.min(99.5, rawBottom));

  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
    isClipped: rawLeft < 0 || rawTop < 0 || rawRight > 100 || rawBottom > 100,
  };
}

/**
 * Resolves the next layer to select on tap, cycling down through stacked layers
 * when tapping repeatedly in the same spot.
 */
export function resolveStackTapSelection(params: {
  layers: StudioLayer[];
  stageRect: DOMRect;
  clientX: number;
  clientY: number;
  prevCycle: TapCycleState | null;
  currentSelectedId: string | null;
  stageElement?: HTMLElement | null;
}): {
  selectedLayer: StudioLayer | null;
  cycleState: TapCycleState | null;
  cycled: boolean;
} {
  const { layers, stageRect, clientX, clientY, prevCycle, currentSelectedId, stageElement } = params;
  const { xPct, yPct } = getNormalizedStagePoint(stageRect, clientX, clientY);
  const ratio = stageRect.width / Math.max(1, stageRect.height);
  const stack = getSelectableLayersAtPoint(layers, xPct, yPct, ratio, stageElement);

  if (stack.length === 0) {
    return { selectedLayer: null, cycleState: null, cycled: false };
  }

  const stackIds = stack.map((l) => l.id);
  const sameSpot =
    prevCycle !== null &&
    isSameTapSpot(prevCycle, clientX, clientY) &&
    stackIds.length > 1;

  if (sameSpot && prevCycle) {
    // Advance cleanly from whichever layer is currently selected (or previous index)
    const curIdx = currentSelectedId ? stackIds.indexOf(currentSelectedId) : prevCycle.index;
    const nextIdx = curIdx >= 0 ? (curIdx + 1) % stack.length : 0;
    return {
      selectedLayer: stack[nextIdx],
      cycleState: {
        clientX,
        clientY,
        stackIds,
        index: nextIdx,
        ts: Date.now(),
      },
      cycled: true,
    };
  }

  // First tap at a new spot picks topmost visible unlocked layer
  return {
    selectedLayer: stack[0],
    cycleState: {
      clientX,
      clientY,
      stackIds,
      index: 0,
      ts: Date.now(),
    },
    cycled: false,
  };
}

/**
 * Extracts up to 8 distinctive colors already used in an art for fast 1-tap swatch picking.
 */
export function extractArtQuickPalette(
  art: {
    accentColor?: string;
    background: { solidColor?: string; gradientColors?: string[] };
    layers: StudioLayer[];
  },
  extraBrandColors: string[] = []
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (raw: string | undefined) => {
    if (!raw) return;
    const clean = raw.trim().toUpperCase();
    if (!/^#[0-9A-F]{3,6}$/.test(clean)) return;
    const full =
      clean.length === 4
        ? `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`
        : clean;
    if (seen.has(full)) return;
    seen.add(full);
    out.push(full);
  };

  push('#FFFFFF');
  push('#09090B');
  push(art.accentColor);
  for (const ly of art.layers) {
    push(ly.style.color);
    push(ly.style.textGradient?.[0]);
    push(ly.style.textGradient?.[1]);
    push(ly.style.bgColor);
  }
  for (const c of art.background.gradientColors ?? []) push(c);
  push(art.background.solidColor);
  for (const c of extraBrandColors) push(c);
  for (const def of ['#FBBF24', '#F97316', '#EF4444', '#A855F7', '#3B82F6', '#10B981']) {
    push(def);
  }
  return out.slice(0, 12);
}
