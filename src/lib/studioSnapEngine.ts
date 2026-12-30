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

    // Top-edge alignment with sibling
    if (!didSnapY && Math.abs(targetY - sib.y) <= threshold) {
      outY = sib.y;
      didSnapY = true;
      guides.push({
        id: `guide-sib-top-${sib.id}`,
        axis: 'y',
        posPercent: sib.y,
        origin: 'sibling',
        label: sib.name,
      });
    }

    // Bottom-edge alignment with sibling
    if (!didSnapY && Math.abs(targetY + height - (sib.y + sib.height)) <= threshold) {
      outY = sib.y + sib.height - height;
      didSnapY = true;
      guides.push({
        id: `guide-sib-bottom-${sib.id}`,
        axis: 'y',
        posPercent: sib.y + sib.height,
        origin: 'sibling',
        label: sib.name,
      });
    }
  }

  // 4. Rule of Thirds soft snapping (33.3% / 66.7%) when no stronger match occurred
  const thirdsTol = Math.min(threshold, 1.35);
  if (!didSnapX) {
    for (const t of [33.33, 66.67]) {
      if (Math.abs(currentCenterX - t) <= thirdsTol) {
        outX = t - width / 2;
        didSnapX = true;
        guides.push({
          id: `guide-thirds-x-${t}`,
          axis: 'x',
          posPercent: t,
          origin: 'thirds',
          label: 'Terço',
        });
        break;
      }
    }
  }
  if (!didSnapY) {
    for (const t of [33.33, 66.67]) {
      if (Math.abs(currentCenterY - t) <= thirdsTol) {
        outY = t - height / 2;
        didSnapY = true;
        guides.push({
          id: `guide-thirds-y-${t}`,
          axis: 'y',
          posPercent: t,
          origin: 'thirds',
          label: 'Terço',
        });
        break;
      }
    }
  }

  // 5. Equal-spacing detection between sibling pairs (horizontal & vertical)
  const spacingTol = Math.max(0.8, threshold * 0.9);
  if (!didSnapX && siblings.length >= 2) {
    const rowSibs = siblings
      .filter((s) => Math.abs(s.y + s.height / 2 - (outY + height / 2)) < Math.max(height, s.height) * 0.85)
      .sort((a, b) => a.x - b.x);
    for (let i = 0; i < rowSibs.length - 1; i++) {
      const a = rowSibs[i];
      const b = rowSibs[i + 1];
      const gap = b.x - (a.x + a.width);
      if (gap < 1 || gap > 45) continue;
      // Candidate placed to the right of b
      const snapRightX = b.x + b.width + gap;
      if (Math.abs(targetX - snapRightX) <= spacingTol) {
        outX = snapRightX;
        didSnapX = true;
        const crossY = Math.round((outY + height / 2) * 10) / 10;
        const label = `${Math.round(gap)}%`;
        guides.push(
          {
            id: `gap-h-1-${a.id}-${b.id}`,
            axis: 'x',
            posPercent: b.x,
            origin: 'spacing',
            gapSpan: { from: a.x + a.width, to: b.x, crossPos: crossY, distanceLabel: label },
          },
          {
            id: `gap-h-2-${b.id}`,
            axis: 'x',
            posPercent: snapRightX,
            origin: 'spacing',
            gapSpan: { from: b.x + b.width, to: snapRightX, crossPos: crossY, distanceLabel: label },
          }
        );
        break;
      }
      // Candidate placed to the left of a
      const snapLeftX = a.x - gap - width;
      if (Math.abs(targetX - snapLeftX) <= spacingTol) {
        outX = snapLeftX;
        didSnapX = true;
        const crossY = Math.round((outY + height / 2) * 10) / 10;
        const label = `${Math.round(gap)}%`;
        guides.push(
          {
            id: `gap-h-l1-${a.id}`,
            axis: 'x',
            posPercent: a.x,
            origin: 'spacing',
            gapSpan: { from: snapLeftX + width, to: a.x, crossPos: crossY, distanceLabel: label },
          },
          {
            id: `gap-h-l2-${a.id}-${b.id}`,
            axis: 'x',
            posPercent: b.x,
            origin: 'spacing',
            gapSpan: { from: a.x + a.width, to: b.x, crossPos: crossY, distanceLabel: label },
          }
        );
        break;
      }
    }
  }

  if (!didSnapY && siblings.length >= 2) {
    const colSibs = siblings
      .filter((s) => Math.abs(s.x + s.width / 2 - (outX + width / 2)) < Math.max(width, s.width) * 0.85)
      .sort((a, b) => a.y - b.y);
    for (let i = 0; i < colSibs.length - 1; i++) {
      const a = colSibs[i];
      const b = colSibs[i + 1];
      const gap = b.y - (a.y + a.height);
      if (gap < 1 || gap > 45) continue;
      const snapBottomY = b.y + b.height + gap;
      if (Math.abs(targetY - snapBottomY) <= spacingTol) {
        outY = snapBottomY;
        didSnapY = true;
        const crossX = Math.round((outX + width / 2) * 10) / 10;
        const label = `${Math.round(gap)}%`;
        guides.push(
          {
            id: `gap-v-1-${a.id}-${b.id}`,
            axis: 'y',
            posPercent: b.y,
            origin: 'spacing',
            gapSpan: { from: a.y + a.height, to: b.y, crossPos: crossX, distanceLabel: label },
          },
          {
            id: `gap-v-2-${b.id}`,
            axis: 'y',
            posPercent: snapBottomY,
            origin: 'spacing',
            gapSpan: { from: b.y + b.height, to: snapBottomY, crossPos: crossX, distanceLabel: label },
          }
        );
        break;
      }
      const snapTopY = a.y - gap - height;
      if (Math.abs(targetY - snapTopY) <= spacingTol) {
        outY = snapTopY;
        didSnapY = true;
        const crossX = Math.round((outX + width / 2) * 10) / 10;
        const label = `${Math.round(gap)}%`;
        guides.push(
          {
            id: `gap-v-t1-${a.id}`,
            axis: 'y',
            posPercent: a.y,
            origin: 'spacing',
            gapSpan: { from: snapTopY + height, to: a.y, crossPos: crossX, distanceLabel: label },
          },
          {
            id: `gap-v-t2-${a.id}-${b.id}`,
            axis: 'y',
            posPercent: b.y,
            origin: 'spacing',
            gapSpan: { from: a.y + a.height, to: b.y, crossPos: crossX, distanceLabel: label },
          }
        );
        break;
      }
    }
  }

  return {
    x: outX,
    y: outY,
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
    default:
      break;
  }

  const minX = layer.width > 100 ? 100 - layer.width : 0;
  const maxX = layer.width > 100 ? 0 : 100 - layer.width;
  const minY = layer.height > 100 ? 100 - layer.height : 0;
  const maxY = layer.height > 100 ? 0 : 100 - layer.height;

  return {
    x: Math.max(minX, Math.min(maxX, nextX)),
    y: Math.max(minY, Math.min(maxY, nextY)),
  };
}

/**
 * Distributes 3+ selected layers with uniform spacing along the horizontal or vertical axis,
 * keeping the two outermost layers anchored in place.
 */
export function distributeLayers(
  layers: StudioLayer[],
  selectedIds: string[],
  axis: 'x' | 'y'
): StudioLayer[] {
  const idSet = new Set(selectedIds);
  const targets = layers
    .filter((l) => idSet.has(l.id) && !l.locked)
    .sort((a, b) => (axis === 'x' ? a.x - b.x : a.y - b.y));
  if (targets.length < 3) return layers;

  const first = targets[0];
  const last = targets[targets.length - 1];
  const startEdge = axis === 'x' ? first.x : first.y;
  const endEdge = axis === 'x' ? last.x + last.width : last.y + last.height;
  const totalSpan = endEdge - startEdge;
  const sumSize = targets.reduce((acc, l) => acc + (axis === 'x' ? l.width : l.height), 0);
  const gap = (totalSpan - sumSize) / (targets.length - 1);

  const posMap = new Map<string, number>();
  let cursor = startEdge;
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    if (i === 0) {
      posMap.set(t.id, startEdge);
      cursor = startEdge + (axis === 'x' ? t.width : t.height) + gap;
    } else if (i === targets.length - 1) {
      posMap.set(t.id, axis === 'x' ? last.x : last.y);
    } else {
      posMap.set(t.id, Math.round(cursor * 100) / 100);
      cursor += (axis === 'x' ? t.width : t.height) + gap;
    }
  }

  return layers.map((l) => {
    const nextPos = posMap.get(l.id);
    if (nextPos === undefined) return l;
    return axis === 'x' ? { ...l, x: nextPos } : { ...l, y: nextPos };
  });
}

/**
 * Aligns 2+ selected layers relative to their combined bounding box (or distributes/matches size).
 */
export function alignLayersToSelection(
  layers: StudioLayer[],
  selectedIds: string[],
  action: StudioAlignmentAction
): StudioLayer[] {
  if (action === 'distribute-h') return distributeLayers(layers, selectedIds, 'x');
  if (action === 'distribute-v') return distributeLayers(layers, selectedIds, 'y');

  const idSet = new Set(selectedIds);
  const targets = layers.filter((l) => idSet.has(l.id) && !l.locked);
  if (targets.length === 0) return layers;

  if (targets.length === 1) {
    const pos = applyLayerAlignment(targets[0], action);
    return layers.map((l) => (l.id === targets[0].id ? { ...l, ...pos } : l));
  }

  const minX = Math.min(...targets.map((l) => l.x));
  const maxX = Math.max(...targets.map((l) => l.x + l.width));
  const minY = Math.min(...targets.map((l) => l.y));
  const maxY = Math.max(...targets.map((l) => l.y + l.height));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const maxW = Math.max(...targets.map((l) => l.width));
  const maxH = Math.max(...targets.map((l) => l.height));

  return layers.map((l) => {
    if (!idSet.has(l.id) || l.locked) return l;
    switch (action) {
      case 'align-left':
        return { ...l, x: Math.round(minX * 100) / 100 };
      case 'align-right':
        return { ...l, x: Math.round((maxX - l.width) * 100) / 100 };
      case 'center-h':
        return { ...l, x: Math.round((cx - l.width / 2) * 100) / 100 };
      case 'align-top':
        return { ...l, y: Math.round(minY * 100) / 100 };
      case 'align-bottom':
        return { ...l, y: Math.round((maxY - l.height) * 100) / 100 };
      case 'center-v':
        return { ...l, y: Math.round((cy - l.height / 2) * 100) / 100 };
      case 'center-both':
        return {
          ...l,
          x: Math.round((cx - l.width / 2) * 100) / 100,
          y: Math.round((cy - l.height / 2) * 100) / 100,
        };
      case 'match-width':
        return { ...l, width: Math.round(maxW * 100) / 100 };
      case 'match-height':
        return { ...l, height: Math.round(maxH * 100) / 100 };
      default:
        return l;
    }
  });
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
