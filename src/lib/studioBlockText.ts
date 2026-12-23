/**
 * Measures each line of a multi-line headline using real canvas font metrics
 * so every line scales cleanly to share the EXACT same visual width ("bloco justificado").
 * Shared by both DOM (StudioArtCanvas) and Canvas 2D (studioCanvas2d).
 */

export interface BlockLineMetric {
  text: string;
  /** Relative scale factor vs base fontSize (or exact px size when computing for a target width) */
  scale: number;
  widthRatio: number;
}

let measureCanvas: HTMLCanvasElement | null = null;

function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureCanvas) {
    measureCanvas = document.createElement('canvas');
  }
  return measureCanvas.getContext('2d');
}

function measureTrackedWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontSizePx: number,
  letterSpacingEm: number
): number {
  const base = ctx.measureText(text).width;
  if (!letterSpacingEm || text.length <= 1) return Math.max(1, base);
  return Math.max(1, base + letterSpacingEm * fontSizePx * (text.length - 1));
}

/**
 * Returns per-line font size multipliers normalized so every non-empty line fits
 * the exact same reference width (`100`% of container). Callers multiply by containerWidth
 * or clamp against a max line height ceiling.
 */
export function computeBlockJustifiedSizesPx(opts: {
  lines: string[];
  targetWidthPx: number;
  fontCss: string;
  fontWeight: number;
  italic?: boolean;
  letterSpacingEm?: number;
  minPx?: number;
  maxPx?: number;
}): number[] {
  const {
    lines,
    targetWidthPx,
    fontCss,
    fontWeight,
    italic = false,
    letterSpacingEm = 0,
    minPx = 8,
    maxPx = 900,
  } = opts;

  const ctx = getMeasureCtx();
  const refSize = 100;
  const fallback = lines.map(() => Math.max(minPx, targetWidthPx * 0.16));
  if (!ctx || targetWidthPx <= 4) return fallback;

  ctx.save();
  ctx.font = `${italic ? 'italic ' : ''}${fontWeight} ${refSize}px ${fontCss}`;

  const out = lines.map((line) => {
    const clean = line.trim();
    if (!clean) return Math.max(minPx, targetWidthPx * 0.08);
    const measured = measureTrackedWidth(ctx, clean, refSize, letterSpacingEm);
    // Slight 0.985 safety factor keeps edges crisp without clipping strokes or Portuguese diacritics
    const fitted = (targetWidthPx * 0.985 * refSize) / measured;
    return Math.max(minPx, Math.min(maxPx, fitted));
  });

  ctx.restore();
  return out;
}

/**
 * Computes relative line scales (normalized so the longest/reference line = 1.0)
 * for pure CSS container-unit (`cqw`) rendering in DOM, ensuring exact match with
 * the user's loaded Google Font once `document.fonts.ready` resolves.
 */
export function computeBlockLineScales(opts: {
  lines: string[];
  fontCss: string;
  fontWeight: number;
  italic?: boolean;
  letterSpacingEm?: number;
  maxBoost?: number;
}): { line: string; scale: number }[] {
  const {
    lines,
    fontCss,
    fontWeight,
    italic = false,
    letterSpacingEm = 0,
    maxBoost = 2.6,
  } = opts;

  const ctx = getMeasureCtx();
  if (!ctx || lines.length <= 1) {
    return lines.map((line) => ({ line, scale: 1 }));
  }

  const refSize = 100;
  ctx.save();
  ctx.font = `${italic ? 'italic ' : ''}${fontWeight} ${refSize}px ${fontCss}`;
  const widths = lines.map((line) => {
    const clean = line.trim();
    if (!clean) return 0;
    return measureTrackedWidth(ctx, clean, refSize, letterSpacingEm);
  });
  ctx.restore();

  const maxWidth = Math.max(...widths, 1);
  return lines.map((line, idx) => {
    const w = widths[idx];
    if (w <= 0) return { line, scale: 1 };
    const ratio = maxWidth / w;
    return {
      line,
      scale: Math.max(0.75, Math.min(maxBoost, Number(ratio.toFixed(4)))),
    };
  });
}

/**
 * Computes an exact px fontSize that fills `targetWidthPx` for each line when using
 * container queries or ResizeObserver-measured widths.
 */
export function computeNormalizedBlockCqw(opts: {
  lines: string[];
  containerWidthRatio: number; // e.g., 0.84 for 84% of canvas width
  fontCss: string;
  fontWeight: number;
  italic?: boolean;
  letterSpacingEm?: number;
  maxLineCqw?: number;
}): { line: string; fontSizeCqw: number }[] {
  const {
    lines,
    containerWidthRatio,
    fontCss,
    fontWeight,
    italic = false,
    letterSpacingEm = 0,
    maxLineCqw = 28,
  } = opts;

  const ctx = getMeasureCtx();
  if (!ctx || lines.length === 0) {
    return lines.map((line) => ({ line, fontSizeCqw: Math.min(maxLineCqw, 12) }));
  }

  // Reference canvas width = 1000px so 1 cqw === 10px
  const targetWidthPx = Math.max(40, containerWidthRatio * 1000);
  const sizesPx = computeBlockJustifiedSizesPx({
    lines,
    targetWidthPx,
    fontCss,
    fontWeight,
    italic,
    letterSpacingEm,
    minPx: 14,
    maxPx: maxLineCqw * 10,
  });

  return lines.map((line, idx) => ({
    line,
    fontSizeCqw: Number((sizesPx[idx] / 10).toFixed(3)),
  }));
}
