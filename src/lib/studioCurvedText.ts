/**
 * Shared geometric engine for curved (arc & 360° circle) text in Lumina Studio.
 * Used by BOTH the DOM/SVG editor (`StudioArtCanvas.tsx`) and the Canvas 2D
 * PNG/JPG/WebM exporter (`studioCanvas2d.ts`) so editor and export match 1:1.
 */

export const CURVE_RADIUS_MIN = 16;
export const CURVE_RADIUS_MAX = 48;
export const CURVE_RADIUS_DEFAULT = 42;

/**
 * Normalizes `textCurveRadius` (percentage of the layer's smaller side) into
 * the safe `[16, 48]` range where diameter fits cleanly inside the box.
 */
export function normalizeCurveRadiusPct(radius?: number): number {
  if (typeof radius !== 'number' || !Number.isFinite(radius)) {
    return CURVE_RADIUS_DEFAULT;
  }
  return Math.max(CURVE_RADIUS_MIN, Math.min(CURVE_RADIUS_MAX, Math.round(radius)));
}

export interface ArcCurveGeometry {
  /** +1 = arch upward (rainbow), -1 = smile downward */
  sign: 1 | -1;
  /** Circle radius in local coordinate units (same scale as `w`, `h`) */
  radius: number;
  /** Circle center X */
  cx: number;
  /** Circle center Y (vertically centered around `h / 2` for nominal text span) */
  centerY: number;
  /** Half angular sweep of the full arc path (radians, ~175.4° each side -> 350.8° total) */
  halfSweep: number;
  /** Midpoint polar angle (radians): -PI/2 (12 o'clock) for arch up, +PI/2 (6 o'clock) for smile down */
  midAngle: number;
  /** Nominal sagitta across the visual chord (used for vertical centering) */
  visualSag: number;
}

/**
 * Computes true circular-arc geometry for `textCurveMode === 'arc'`.
 *
 * Scale-invariant: calling this with `(1000, vbH, curve)` in SVG and with
 * `(wPx, hPx, curve)` in Canvas 2D produces identical geometry.
 *
 * The path spans ~350.8° around the computed circle so long strings never get
 * silently clipped by SVG `<textPath>` or piled up at endpoints in Canvas 2D.
 */
export function computeArcCurveGeometry(
  w: number,
  h: number,
  curve: number
): ArcCurveGeometry {
  const safeW = Math.max(10, w);
  const safeH = Math.max(10, h);
  const clamped = Math.max(-100, Math.min(100, curve));
  const sign: 1 | -1 = clamped >= 0 ? 1 : -1;
  const absT = Math.max(0.01, Math.abs(clamped) / 100);

  // Smooth eased bend curve:
  // - 25% -> ~21° gentle arch
  // - 55% -> ~67° classic Photoshop flyer arch
  // - 70% -> ~99° strong headline arch
  // - 100% -> 180° full semicircle arch
  const eased = 0.28 * absT + 0.72 * absT * absT;
  const nominalSweep = Math.max(0.03, eased * Math.PI);
  const nominalHalfChord = safeW * 0.45;
  const sinHalf = Math.sin(nominalSweep / 2);
  const radius = Math.max(nominalHalfChord, nominalHalfChord / Math.max(0.005, sinHalf));

  // Center the arc vertically around `safeH / 2` using typical text chord (78% of box width)
  const visHalfChord = Math.min(radius * 0.995, safeW * 0.39);
  const visualSag = radius - Math.sqrt(Math.max(0, radius * radius - visHalfChord * visHalfChord));

  const cx = safeW / 2;
  const cy = safeH / 2;
  const centerY = sign > 0 ? cy + radius - visualSag * 0.5 : cy - radius + visualSag * 0.5;
  const midAngle = sign > 0 ? -Math.PI / 2 : Math.PI / 2;

  return {
    sign,
    radius,
    cx,
    centerY,
    halfSweep: Math.PI - 0.08,
    midAngle,
    visualSag,
  };
}

/**
 * Computes concentric radius for line `lineIdx` of a multi-line curved arc
 * so stacked lines form clean parallel curves without colliding or inverting.
 */
export function computeConcentricArcRadius(
  baseRadius: number,
  lineIdx: number,
  totalLines: number,
  lineStep: number,
  sign: 1 | -1
): number {
  if (totalLines <= 1) return baseRadius;
  const lineOffset = (lineIdx - (totalLines - 1) / 2) * lineStep;
  const rawR = sign > 0 ? baseRadius - lineOffset : baseRadius + lineOffset;
  return Math.max(lineStep * 0.9, rawR);
}

/**
 * Builds an SVG circular arc `d` attribute with NO `<path transform>` required.
 * Midpoint (`startOffset="50%"`) sits at 12 o'clock (`sign > 0`) or 6 o'clock (`sign < 0`),
 * with text always reading left-to-right and right-side up.
 */
export function buildSvgArcPath(
  cx: number,
  centerY: number,
  radius: number,
  sign: 1 | -1,
  halfSweep: number
): string {
  const safeR = Math.max(1, radius);
  const clampedHalf = Math.max(0.05, Math.min(Math.PI - 0.02, halfSweep));
  const startAngle = sign > 0 ? -Math.PI / 2 - clampedHalf : Math.PI / 2 + clampedHalf;
  const endAngle = sign > 0 ? -Math.PI / 2 + clampedHalf : Math.PI / 2 - clampedHalf;

  const x0 = cx + safeR * Math.cos(startAngle);
  const y0 = centerY + safeR * Math.sin(startAngle);
  const x1 = cx + safeR * Math.cos(endAngle);
  const y1 = centerY + safeR * Math.sin(endAngle);

  const largeArc = clampedHalf * 2 > Math.PI ? 1 : 0;
  const sweep = sign > 0 ? 1 : 0;
  return `M ${x0.toFixed(2)},${y0.toFixed(2)} A ${safeR.toFixed(2)},${safeR.toFixed(2)} 0 ${largeArc},${sweep} ${x1.toFixed(2)},${y1.toFixed(2)}`;
}

/**
 * Builds an SVG full-circle ring `d` attribute starting at 6 o'clock (plus `rotationDeg`),
 * sweeping clockwise so `startOffset="50%"` places the center of the text at 12 o'clock
 * (top, right-side up) — matching Canvas 2D `drawCircularText2d` 1:1.
 *
 * Baking `rotationDeg` directly into the path coordinates avoids browser quirks
 * where `transform` on a `<path>` inside `<defs>` is ignored by `<textPath>`.
 */
export function buildSvgCirclePath(
  cx: number,
  cy: number,
  radius: number,
  rotationDeg: number
): string {
  const safeR = Math.max(1, radius);
  const rotRad = (rotationDeg * Math.PI) / 180;
  const eps = 0.002;
  const startAngle = Math.PI / 2 + rotRad + eps;
  const endAngle = Math.PI / 2 + rotRad - eps;

  const x0 = cx + safeR * Math.cos(startAngle);
  const y0 = cy + safeR * Math.sin(startAngle);
  const x1 = cx + safeR * Math.cos(endAngle);
  const y1 = cy + safeR * Math.sin(endAngle);

  return `M ${x0.toFixed(2)},${y0.toFixed(2)} A ${safeR.toFixed(2)},${safeR.toFixed(2)} 0 1,1 ${x1.toFixed(2)},${y1.toFixed(2)}`;
}

/**
 * Computes SVG `userSpaceOnUse` linearGradient endpoints matching CSS `linear-gradient(angleDeg, ...)`.
 */
export function computeSvgLinearGradientCoords(
  w: number,
  h: number,
  angleDeg: number
): { x1: number; y1: number; x2: number; y2: number } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const cx = w / 2;
  const cy = h / 2;
  const dx = Math.cos(rad) * (w * 0.5);
  const dy = Math.sin(rad) * (h * 0.5);
  return {
    x1: cx - dx,
    y1: cy - dy,
    x2: cx + dx,
    y2: cy + dy,
  };
}
