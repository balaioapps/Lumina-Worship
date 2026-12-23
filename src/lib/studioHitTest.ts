import type { StudioLayer } from '../types/studio';

export const DRAG_DEADZONE_PX = 6;
export const TAP_CYCLE_RADIUS_PX = 22;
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

/**
 * Returns all selectable (visible, unlocked) layers under a normalized stage point,
 * ordered topmost (highest zIndex) first.
 */
export function getSelectableLayersAtPoint(
  layers: StudioLayer[],
  xPct: number,
  yPct: number,
  stageRatio: number
): StudioLayer[] {
  return [...layers]
    .filter((l) => l.visible && !l.locked)
    .sort((a, b) => b.zIndex - a.zIndex)
    .filter((l) => isPointInLayerPct(l, xPct, yPct, stageRatio));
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
}): {
  selectedLayer: StudioLayer | null;
  cycleState: TapCycleState | null;
  cycled: boolean;
} {
  const { layers, stageRect, clientX, clientY, prevCycle, currentSelectedId } = params;
  const { xPct, yPct } = getNormalizedStagePoint(stageRect, clientX, clientY);
  const ratio = stageRect.width / Math.max(1, stageRect.height);
  const stack = getSelectableLayersAtPoint(layers, xPct, yPct, ratio);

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
