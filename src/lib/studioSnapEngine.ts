import type {
  StudioAlignmentAction,
  StudioLayer,
  StudioSnapGuide,
} from '../types/studio';

export interface ComputeSnapOptions {
  layerId?: string;
  activeLayer?: StudioLayer;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  targetX?: number;
  targetY?: number;
  width?: number;
  height?: number;
  otherLayers?: StudioLayer[];
  threshold?: number; // snapping tolerance in % (default 2.0)
  includeEdges?: boolean;
}

export interface SnapResult {
  x: number;
  y: number;
  guides: StudioSnapGuide[];
  didSnapX: boolean;
  didSnapY: boolean;
}

/**
 * Computes magnetic snapping against canvas center, canvas margins,
 * and sibling layer centers / edges with visual guide output.
 */
export function computeMagneticSnap(opts: ComputeSnapOptions): SnapResult {
  const {
    otherLayers = [],
    threshold = 2.0,
    includeEdges = true,
  } = opts;

  const targetId = opts.layerId ?? opts.activeLayer?.id;
  const targetX = opts.x ?? opts.targetX ?? 0;
  const targetY = opts.y ?? opts.targetY ?? 0;
  const width = opts.w ?? opts.width ?? 10;
  const height = opts.h ?? opts.height ?? 10;

  let outX = targetX;
  let outY = targetY;
  const guides: StudioSnapGuide[] = [];
  let didSnapX = false;
  let didSnapY = false;

  const currentCenterX = targetX + width / 2;
  const currentCenterY = targetY + height / 2;

  // 1. Snapping to Stage Center (50%)
  if (Math.abs(currentCenterX - 50) <= threshold) {
    outX = 50 - width / 2;
    didSnapX = true;
    guides.push({
      id: 'guide-stage-cx',
      axis: 'x',
      posPercent: 50,
      origin: 'stage',
      label: 'Centro',
    });
  }

  if (Math.abs(currentCenterY - 50) <= threshold) {
    outY = 50 - height / 2;
    didSnapY = true;
    guides.push({
      id: 'guide-stage-cy',
      axis: 'y',
      posPercent: 50,
      origin: 'stage',
      label: 'Centro',
    });
  }

  // 2. Snapping to Stage Margins (Safe Area: 6% and 94%)
  if (!didSnapX && includeEdges) {
    if (Math.abs(targetX - 6) <= threshold) {
      outX = 6;
      didSnapX = true;
      guides.push({
        id: 'guide-stage-left',
        axis: 'x',
        posPercent: 6,
        origin: 'stage',
        label: 'Margem',
      });
    } else if (Math.abs(targetX + width - 94) <= threshold) {
      outX = 94 - width;
      didSnapX = true;
      guides.push({
        id: 'guide-stage-right',
        axis: 'x',
        posPercent: 94,
        origin: 'stage',
        label: 'Margem',
      });
    }
  }

  if (!didSnapY && includeEdges) {
    if (Math.abs(targetY - 6) <= threshold) {
      outY = 6;
      didSnapY = true;
      guides.push({
        id: 'guide-stage-top',
        axis: 'y',
        posPercent: 6,
        origin: 'stage',
        label: 'Margem',
      });
    } else if (Math.abs(targetY + height - 94) <= threshold) {
      outY = 94 - height;
      didSnapY = true;
      guides.push({
        id: 'guide-stage-bottom',
        axis: 'y',
        posPercent: 94,
        origin: 'stage',
        label: 'Margem',
      });
    }
  }

  // 3. Snapping to Sibling Layers
  const siblings = otherLayers.filter(
    (l) => l.id !== targetId && l.visible && !l.locked
  );

  for (const sib of siblings) {
    const sibCenterX = sib.x + sib.width / 2;
    const sibCenterY = sib.y + sib.height / 2;

    // Horizontal center alignment with sibling
    if (!didSnapX && Math.abs(currentCenterX - sibCenterX) <= threshold) {
      outX = sibCenterX - width / 2;
      didSnapX = true;
      guides.push({
        id: `guide-sib-cx-${sib.id}`,
        axis: 'x',
        posPercent: sibCenterX,
        origin: 'sibling',
        label: sib.name,
      });
    }

    // Vertical center alignment with sibling
    if (!didSnapY && Math.abs(currentCenterY - sibCenterY) <= threshold) {
      outY = sibCenterY - height / 2;
      didSnapY = true;
      guides.push({
        id: `guide-sib-cy-${sib.id}`,
        axis: 'y',
        posPercent: sibCenterY,
        origin: 'sibling',
        label: sib.name,
      });
    }

    // Left-edge alignment with sibling
    if (!didSnapX && Math.abs(targetX - sib.x) <= threshold) {
      outX = sib.x;
      didSnapX = true;
      guides.push({
        id: `guide-sib-left-${sib.id}`,
        axis: 'x',
        posPercent: sib.x,
        origin: 'sibling',
        label: sib.name,
      });
    }

    // Right-edge alignment with sibling
    if (!didSnapX && Math.abs(targetX + width - (sib.x + sib.width)) <= threshold) {
      outX = sib.x + sib.width - width;
      didSnapX = true;
      guides.push({
        id: `guide-sib-right-${sib.id}`,
        axis: 'x',
        posPercent: sib.x + sib.width,
        origin: 'sibling',
        label: sib.name,
      });
    }
  }

  return {
    x: Math.max(0, Math.min(100 - width, outX)),
    y: Math.max(0, Math.min(100 - height, outY)),
    guides,
    didSnapX,
    didSnapY,
  };
}

/**
 * Calculates new X/Y positions for instant layer alignment actions.
 */
export function applyLayerAlignment(
  layer: StudioLayer,
  action: StudioAlignmentAction,
  safeMargin: number = 6
): { x: number; y: number } {
  let nextX = layer.x;
  let nextY = layer.y;

  switch (action) {
    case 'center-h':
      nextX = Math.round(((100 - layer.width) / 2) * 10) / 10;
      break;
    case 'center-v':
      nextY = Math.round(((100 - layer.height) / 2) * 10) / 10;
      break;
    case 'center-both':
      nextX = Math.round(((100 - layer.width) / 2) * 10) / 10;
      nextY = Math.round(((100 - layer.height) / 2) * 10) / 10;
      break;
    case 'align-left':
      nextX = safeMargin;
      break;
    case 'align-right':
      nextX = Math.round((100 - layer.width - safeMargin) * 10) / 10;
      break;
    case 'align-top':
      nextY = safeMargin;
      break;
    case 'align-bottom':
      nextY = Math.round((100 - layer.height - safeMargin) * 10) / 10;
      break;
  }

  return {
    x: Math.max(0, Math.min(100 - layer.width, nextX)),
    y: Math.max(0, Math.min(100 - layer.height, nextY)),
  };
}

/**
 * Vibration feedback for touch gestures and snapping in the mobile studio.
 */
export function triggerStudioHaptic(
  type: 'light' | 'medium' | 'success' | 'warning' = 'light'
): void {
  if (typeof window === 'undefined' || !('navigator' in window)) return;
  try {
    if (typeof navigator.vibrate === 'function') {
      switch (type) {
        case 'light':
          navigator.vibrate(12);
          break;
        case 'medium':
          navigator.vibrate(25);
          break;
        case 'success':
          navigator.vibrate([15, 40, 20]);
          break;
        case 'warning':
          navigator.vibrate([30, 60, 30]);
          break;
      }
    }
  } catch {
    // Vibration ignored or not permitted in webview/iframe
  }
}
