import QRCode from 'qrcode';
import { getStudioAssetById } from '../data/studioAssetPack';
import { buildPatternDataUri } from '../data/studioBackgrounds';
import { resolveStudioFontCss } from '../data/studioFonts';
import { getStudioGraphicById } from '../data/studioGraphics';
import { getThemeById } from '../data/themes';
import { buildInstagramUrl, formatInstagramDisplay } from './instagramLink';
import { buildPixBrCode } from './pixBrCode';
import { computeBlockJustifiedSizesPx } from './studioBlockText';
import {
  computeArcCurveGeometry,
  computeConcentricArcRadius,
  normalizeCurveRadiusPct,
} from './studioCurvedText';
import {
  buildStyledTextSegments,
  hasTextAccentRuns,
  splitSegmentsByNewline,
  type StudioTextSegment,
} from './studioTextRuns';
import { buildCutoutCacheKey, ensureCutoutCanvas } from './studioCutout';
import {
  buildImagePolishCacheKey,
  drawImageGrainOverlayOnCtx,
  ensureEnhancedCanvas,
  hasFilmGrain,
  hasPixelPolish,
} from './studioImageEnhance';
import { getFilmGrainCanvas, getOrganicSmokeCanvas } from './studioFilmGrain';
import { computeBottomFadeStops } from './studioFormats';
import {
  CINEMA_EDGE_FLARES,
  CINEMA_MICRO_DOTS,
  CINEMA_SPARKS,
  FX_PARTICLE_SEEDS,
  getStudioMetalSpec,
} from './studioMetalFx';
import {
  buildDuotoneCacheKey,
  ensureDuotoneCanvas,
  hasCanvasOrImageTransparency,
  resolveImageTint,
} from './studioPhotoEffects';
import { buildSpeakerSilhouetteSvgDataUri } from './studioPlaceholders';
import {
  computeNewYearClockAngles,
  drawGoldSilkCorners2d,
  drawOrnateGoldClockDial2d,
  drawOrnateGoldClockHands2d,
  getNewYearClockDialUrl,
  isLightHexColor,
  rgbaFromHex,
  shadeHex,
} from './studioRealisticMaterials';
import {
  STUDIO_FX_VARIANT_META,
  type StudioArt,
  type StudioBlendMode,
  type StudioLayerStyle,
  type StudioShapeVariant,
} from '../types/studio';
import type { InstagramConfig, PixOfferConfig } from '../types/worship';

const placeholderImgCache = new Map<string, HTMLImageElement>();
const MAX_PLACEHOLDER_IMG_CACHE = 40;

function getPlaceholderImage2d(rimColor: string, coreColor: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const key = `${rimColor}|${coreColor}`;
  const existing = placeholderImgCache.get(key);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  if (placeholderImgCache.size >= MAX_PLACEHOLDER_IMG_CACHE) {
    const oldestKey = placeholderImgCache.keys().next().value;
    if (oldestKey) placeholderImgCache.delete(oldestKey);
  }
  const img = new Image();
  img.src = buildSpeakerSilhouetteSvgDataUri(rimColor, coreColor);
  placeholderImgCache.set(key, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function hexToRgba2d(hex: string | undefined, alpha: number): string {
  if (!hex) return `rgba(0,0,0,${alpha})`;
  const clean = hex.trim().replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) {
    return `rgba(0,0,0,${alpha})`;
  }
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
}

function mapBlendToComposite(mode: StudioBlendMode): GlobalCompositeOperation {
  switch (mode) {
    case 'multiply':
      return 'multiply';
    case 'screen':
      return 'screen';
    case 'overlay':
      return 'overlay';
    case 'soft-light':
      return 'soft-light';
    case 'lighten':
      return 'lighten';
    case 'color-dodge':
      return 'color-dodge';
    default:
      return 'source-over';
  }
}

interface CurvedCharGlyph {
  ch: string;
  width: number;
  color?: string;
  fontStr?: string;
}

interface CurvedDrawOptions {
  letterSpacingPx: number;
  wordSpacingPx: number;
  lineHeight: number;
  baseFontCss: string;
  italicPrefix: string;
  weight: number | string;
  accentLines?: StudioTextSegment[][] | null;
  allowSegmentColor: boolean;
}

function buildCurvedGlyphsForLine(
  ctx: CanvasRenderingContext2D,
  plainLine: string,
  segs: StudioTextSegment[] | null | undefined,
  fs: number,
  opts: CurvedDrawOptions
): CurvedCharGlyph[] {
  const glyphs: CurvedCharGlyph[] = [];
  const defaultFont = `${opts.italicPrefix}${opts.weight} ${fs}px ${opts.baseFontCss}`;
  const measureGlyph = (ch: string, fontStr: string): number => {
    ctx.font = fontStr;
    const baseW = ctx.measureText(ch).width;
    const extraSpace = ch === ' ' ? opts.wordSpacingPx : 0;
    return baseW + opts.letterSpacingPx + extraSpace;
  };

  if (segs && segs.length > 0) {
    for (const seg of segs) {
      const segFontCss = seg.fontFamily ? resolveStudioFontCss(seg.fontFamily) : opts.baseFontCss;
      const fontStr = `${opts.italicPrefix}${opts.weight} ${fs}px ${segFontCss}`;
      for (const ch of Array.from(seg.text)) {
        glyphs.push({
          ch,
          width: measureGlyph(ch, fontStr),
          color: opts.allowSegmentColor ? seg.color : undefined,
          fontStr,
        });
      }
    }
  } else {
    for (const ch of Array.from(plainLine)) {
      glyphs.push({
        ch,
        width: measureGlyph(ch, defaultFont),
        fontStr: defaultFont,
      });
    }
  }
  ctx.font = defaultFont;
  return glyphs;
}

function drawCurvedText2d(
  ctx: CanvasRenderingContext2D,
  text: string,
  w: number,
  h: number,
  curve: number,
  strokeW: number,
  strokeColor: string,
  fs: number,
  fillStyle: string | CanvasGradient,
  opts: CurvedDrawOptions
) {
  const plainLines = text.split('\n');
  const lineCount = Math.max(
    1,
    opts.accentLines && opts.accentLines.length > 0 ? opts.accentLines.length : plainLines.length
  );
  const geo = computeArcCurveGeometry(w, h, curve);
  const lineStep = fs * Math.max(0.7, opts.lineHeight || 1.15);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (strokeW > 0) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.2, strokeW * fs * 0.045);
    ctx.lineJoin = 'round';
  }

  const defaultFont = `${opts.italicPrefix}${opts.weight} ${fs}px ${opts.baseFontCss}`;
  const drawFill = fillStyle !== 'transparent';

  for (let lineIdx = 0; lineIdx < lineCount; lineIdx++) {
    const segs = opts.accentLines ? opts.accentLines[lineIdx] ?? [] : null;
    const plainLine = plainLines[lineIdx] ?? '';
    const glyphs = buildCurvedGlyphsForLine(ctx, plainLine, segs, fs, opts);
    if (glyphs.length === 0) continue;

    const rLine = computeConcentricArcRadius(geo.radius, lineIdx, lineCount, lineStep, geo.sign);
    // Subtract trailing letterSpacingPx so centered line aligns symmetrically
    const totalTextW =
      glyphs.reduce((s, g) => s + g.width, 0) - (glyphs.length > 0 ? opts.letterSpacingPx : 0);
    let cursor = -totalTextW / 2;

    for (let i = 0; i < glyphs.length; i++) {
      const g = glyphs[i];
      const charCenter = cursor + g.width / 2;
      const dTheta = charCenter / rLine;
      cursor += g.width;

      // Match SVG arc path sweep cleanly without piling characters at endpoints
      if (Math.abs(dTheta) > geo.halfSweep) continue;

      const polarAngle = geo.sign > 0 ? geo.midAngle + dTheta : geo.midAngle - dTheta;
      const px = geo.cx + Math.cos(polarAngle) * rLine;
      const py = geo.centerY + Math.sin(polarAngle) * rLine;
      const rot = geo.sign > 0 ? polarAngle + Math.PI / 2 : polarAngle - Math.PI / 2;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.font = g.fontStr ?? defaultFont;
      if (strokeW > 0) ctx.strokeText(g.ch, 0, 0);
      if (drawFill) {
        ctx.fillStyle = g.color ?? fillStyle;
        ctx.fillText(g.ch, 0, 0);
      }
      ctx.restore();
    }
  }
  ctx.font = defaultFont;
}

function drawCircularText2d(
  ctx: CanvasRenderingContext2D,
  text: string,
  w: number,
  h: number,
  radiusPct: number,
  rotCurve: number,
  strokeW: number,
  strokeColor: string,
  fs: number,
  fillStyle: string | CanvasGradient,
  opts: CurvedDrawOptions
) {
  const joinedPlain = text.split('\n').join(' ');
  let joinedSegs: StudioTextSegment[] | null = null;
  if (opts.accentLines && opts.accentLines.length > 0) {
    joinedSegs = [];
    opts.accentLines.forEach((lineSegs, idx) => {
      if (idx > 0) joinedSegs!.push({ text: ' ', isAccent: false, start: 0, end: 1 });
      joinedSegs!.push(...lineSegs);
    });
  }

  const glyphs = buildCurvedGlyphsForLine(ctx, joinedPlain, joinedSegs, fs, opts);
  if (glyphs.length === 0) return;

  const cx = w / 2;
  const cy = h / 2;
  const normRadiusPct = normalizeCurveRadiusPct(radiusPct);
  const radius = Math.max(16, Math.min(w, h) * (normRadiusPct / 100));
  const totalTextW =
    glyphs.reduce((s, g) => s + g.width, 0) - (glyphs.length > 0 ? opts.letterSpacingPx : 0);
  const baseAngle = -Math.PI / 2 + (rotCurve / 100) * Math.PI;
  const maxHalfAngle = Math.PI - 0.002;
  let cursor = -totalTextW / 2;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (strokeW > 0) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1.2, strokeW * fs * 0.045);
    ctx.lineJoin = 'round';
  }

  const defaultFont = `${opts.italicPrefix}${opts.weight} ${fs}px ${opts.baseFontCss}`;
  const drawFill = fillStyle !== 'transparent';

  for (let i = 0; i < glyphs.length; i++) {
    const g = glyphs[i];
    const charCenter = cursor + g.width / 2;
    const dTheta = charCenter / radius;
    cursor += g.width;

    // Stop cleanly at 360° matching SVG <textPath> without overlapping double-printed glyphs
    if (Math.abs(dTheta) > maxHalfAngle) continue;

    const midAngle = baseAngle + dTheta;
    const px = cx + Math.cos(midAngle) * radius;
    const py = cy + Math.sin(midAngle) * radius;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(midAngle + Math.PI / 2);
    ctx.font = g.fontStr ?? defaultFont;
    if (strokeW > 0) ctx.strokeText(g.ch, 0, 0);
    if (drawFill) {
      ctx.fillStyle = g.color ?? fillStyle;
      ctx.fillText(g.ch, 0, 0);
    }
    ctx.restore();
  }
  ctx.font = defaultFont;
}

const qrImageCache = new Map<string, HTMLImageElement>();
const svgGraphicCache = new Map<string, HTMLImageElement>();
const themeBackdropCache = new Map<string, HTMLImageElement>();
const patternImageCache = new Map<string, { img: HTMLImageElement; tileSize: number }>();
const MAX_THEME_BACKDROP_CACHE = 40;
const MAX_PATTERN_IMAGE_CACHE = 40;

function loadCachedThemeBackdrop(url: string | undefined): HTMLImageElement | null {
  if (!url) return null;
  const existing = themeBackdropCache.get(url);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  if (themeBackdropCache.size >= MAX_THEME_BACKDROP_CACHE) {
    const oldestKey = themeBackdropCache.keys().next().value;
    if (oldestKey) themeBackdropCache.delete(oldestKey);
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.referrerPolicy = 'no-referrer';
  img.src = url;
  themeBackdropCache.set(url, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function loadCachedPatternImg(
  patternId: string | undefined,
  color: string | undefined
): { img: HTMLImageElement; tileSize: number } | null {
  if (typeof Image === 'undefined' || !patternId || patternId === 'none') return null;
  const safeColor = sanitizeSvgColor2d(color, '#ffffff');
  const key = `${patternId}|${safeColor}`;
  const existing = patternImageCache.get(key);
  if (existing) {
    return existing.img.complete && existing.img.naturalWidth > 0 ? existing : null;
  }
  const pat = buildPatternDataUri(patternId, safeColor);
  if (!pat) return null;
  const match = pat.uri.match(/^url\("([^"]+)"\)$/);
  const dataUrl = match?.[1];
  if (!dataUrl) return null;
  if (patternImageCache.size >= MAX_PATTERN_IMAGE_CACHE) {
    const oldestKey = patternImageCache.keys().next().value;
    if (oldestKey) patternImageCache.delete(oldestKey);
  }
  const img = new Image();
  img.src = dataUrl;
  const entry = { img, tileSize: pat.tileSize };
  patternImageCache.set(key, entry);
  return img.complete && img.naturalWidth > 0 ? entry : null;
}

function loadCachedQr(
  payload: string,
  fetcher: (text: string) => Promise<string>
): HTMLImageElement | null {
  if (!payload) return null;
  const existing = qrImageCache.get(payload);
  if (existing) return existing.complete ? existing : null;

  if (qrImageCache.size >= 120) {
    const oldestKey = qrImageCache.keys().next().value;
    if (oldestKey) qrImageCache.delete(oldestKey);
  }

  const img = new Image();
  qrImageCache.set(payload, img);
  void fetcher(payload)
    .then((dataUrl) => {
      img.src = dataUrl;
    })
    .catch(() => {
      qrImageCache.delete(payload);
    });
  return null;
}

function sanitizeSvgColor2d(value: string | undefined, fallback: string): string {
  const clean = String(value ?? '').trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(clean)) return clean;
  if (/^(?:rgb|rgba|hsl|hsla)\([0-9.,%\s/+-]+\)$/i.test(clean)) return clean;
  if (/^[a-zA-Z]{3,24}$/.test(clean)) return clean;
  return fallback;
}

function loadCachedGraphicImg(
  graphicId: string,
  color: string,
  fillMode: 'solid' | 'gradient' | 'outline',
  g1: string,
  g2: string,
  strokeWidth = 3
): HTMLImageElement | null {
  const item = getStudioGraphicById(graphicId);
  if (!item) return null;
  const safeColor = sanitizeSvgColor2d(color, '#fbbf24');
  const safeG1 = sanitizeSvgColor2d(g1, safeColor);
  const safeG2 = sanitizeSvgColor2d(g2, '#ffffff');
  const safeStrokeW = Math.max(0.5, Math.min(24, Number.isFinite(strokeWidth) ? strokeWidth : 3));
  const key = `${graphicId}|${safeColor}|${fillMode}|${safeG1}|${safeG2}|${safeStrokeW}`;
  const existing = svgGraphicCache.get(key);
  if (existing) return existing.complete && existing.naturalWidth > 0 ? existing : null;

  if (svgGraphicCache.size >= 240) {
    const oldestKey = svgGraphicCache.keys().next().value;
    if (oldestKey) svgGraphicCache.delete(oldestKey);
  }

  let body = item.svg;
  let defs = '';
  if (fillMode === 'gradient') {
    defs = `<defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${safeG1}"/><stop offset="100%" stop-color="${safeG2}"/></linearGradient></defs>`;
    body = body.replace(/currentColor/g, 'url(#g)');
  } else if (fillMode === 'outline') {
    body = body
      .replace(/fill="currentColor"/g, `fill="none" stroke="${safeColor}" stroke-width="${safeStrokeW}"`)
      .replace(/stroke="currentColor"/g, `stroke="${safeColor}"`);
  } else {
    body = body.replace(/currentColor/g, safeColor);
  }
  const preserve =
    item.category === 'molduras' || item.category === 'divisores' ? 'none' : 'xMidYMid meet';
  const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${item.viewBox}" preserveAspectRatio="${preserve}">${defs}${body}</svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
  svgGraphicCache.set(key, img);
  return img.complete && img.naturalWidth > 0 ? img : null;
}

async function makeQrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 360,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#0f172a', light: '#ffffff' },
  });
}

function applyBoxShadow2d(
  ctx: CanvasRenderingContext2D,
  boxShadow: string | undefined,
  scalePx: number
) {
  if (!boxShadow || boxShadow === 'none') return;
  const firstLayer = boxShadow.split(/,(?![^(]*\))/)[0]?.trim();
  if (!firstLayer) return;
  const colorMatch = firstLayer.match(/(rgba?\([^)]+\)|hsla?\([^)]+\)|#[0-9a-fA-F]{3,8})\s*$/);
  const color = colorMatch ? colorMatch[1] : 'rgba(0,0,0,0.35)';
  const numsPart = colorMatch ? firstLayer.slice(0, colorMatch.index).trim() : firstLayer;
  const nums = numsPart
    .split(/\s+/)
    .map((tok) => parseFloat(tok))
    .filter((n) => Number.isFinite(n));
  if (nums.length < 2) return;
  ctx.shadowOffsetX = nums[0] * scalePx;
  ctx.shadowOffsetY = nums[1] * scalePx;
  ctx.shadowBlur = Math.max(0, (nums[2] ?? 0) * scalePx);
  ctx.shadowColor = color;
}

function drawBackdropBlur2d(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  radius: number,
  blurPx: number
) {
  if (!('filter' in ctx) || blurPx <= 0 || w < 2 || h < 2) return;
  const srcCanvas = ctx.canvas;
  if (!srcCanvas || srcCanvas.width < 2 || srcCanvas.height < 2) return;
  const matrix = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
  if (!matrix) return;

  let off: HTMLCanvasElement | null = null;
  try {
    const pad = Math.ceil(blurPx * 2);
    const snapW = Math.max(4, Math.ceil(w + pad * 2));
    const snapH = Math.max(4, Math.ceil(h + pad * 2));
    off = document.createElement('canvas');
    off.width = snapW;
    off.height = snapH;
    const octx = off.getContext('2d');
    if (!octx) return;

    // Sample the rendered scene underneath this layer using the inverse transform
    const inv = matrix.inverse();
    octx.save();
    octx.translate(pad, pad);
    octx.transform(inv.a, inv.b, inv.c, inv.d, inv.e, inv.f);
    octx.drawImage(srcCanvas, 0, 0);
    octx.restore();

    ctx.save();
    drawRoundedRect2d(ctx, 0, 0, w, h, radius);
    ctx.clip();
    ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
    ctx.drawImage(off, -pad, -pad);
    ctx.restore();
  } catch {
    // Graceful fallback if inverse matrix or canvas copy is unavailable
  } finally {
    if (off) {
      off.width = 0;
      off.height = 0;
    }
  }
}

function drawRoundedRect2d(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function createAngledLinearGradient2d(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  angleDeg: number,
  shiftPx = 0
): CanvasGradient {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const cx = w / 2;
  const cy = h / 2;
  const halfLen = (Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad))) / 2;
  const dx = Math.cos(rad) * halfLen;
  const dy = Math.sin(rad) * halfLen;
  return ctx.createLinearGradient(cx - dx + shiftPx, cy - dy, cx + dx - shiftPx, cy + dy);
}

function traceShapePolygon2d(
  ctx: CanvasRenderingContext2D,
  variant: StudioShapeVariant,
  w: number,
  h: number
): boolean {
  const polyMap: Partial<Record<StudioShapeVariant, Array<[number, number]>>> = {
    diamond: [
      [0.5, 0],
      [1, 0.5],
      [0.5, 1],
      [0, 0.5],
    ],
    'diamond-outline': [
      [0.5, 0.03],
      [0.97, 0.5],
      [0.5, 0.97],
      [0.03, 0.5],
    ],
    triangle: [
      [0.5, 0],
      [1, 1],
      [0, 1],
    ],
    'triangle-outline': [
      [0.5, 0.03],
      [0.97, 0.97],
      [0.03, 0.97],
    ],
    pentagon: [
      [0.5, 0.02],
      [0.98, 0.38],
      [0.8, 0.96],
      [0.2, 0.96],
      [0.02, 0.38],
    ],
    hexagon: [
      [0.25, 0.04],
      [0.75, 0.04],
      [1, 0.5],
      [0.75, 0.96],
      [0.25, 0.96],
      [0, 0.5],
    ],
    'hexagon-outline': [
      [0.25, 0.05],
      [0.75, 0.05],
      [0.98, 0.5],
      [0.75, 0.95],
      [0.25, 0.95],
      [0.02, 0.5],
    ],
    octagon: [
      [0.3, 0.02],
      [0.7, 0.02],
      [0.98, 0.3],
      [0.98, 0.7],
      [0.7, 0.98],
      [0.3, 0.98],
      [0.02, 0.7],
      [0.02, 0.3],
    ],
    star: [
      [0.5, 0],
      [0.61, 0.35],
      [0.98, 0.35],
      [0.68, 0.57],
      [0.79, 0.91],
      [0.5, 0.7],
      [0.21, 0.91],
      [0.32, 0.57],
      [0.02, 0.35],
      [0.39, 0.35],
    ],
    cross: [
      [0.34, 0],
      [0.66, 0],
      [0.66, 0.34],
      [1, 0.34],
      [1, 0.66],
      [0.66, 0.66],
      [0.66, 1],
      [0.34, 1],
      [0.34, 0.66],
      [0, 0.66],
      [0, 0.34],
      [0.34, 0.34],
    ],
    ribbon: [
      [0, 0],
      [1, 0],
      [0.93, 0.5],
      [1, 1],
      [0, 1],
      [0.07, 0.5],
    ],
  };
  const pts = polyMap[variant];
  if (!pts || pts.length < 3) return false;
  ctx.beginPath();
  ctx.moveTo(pts[0][0] * w, pts[0][1] * h);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0] * w, pts[i][1] * h);
  }
  ctx.closePath();
  return true;
}

function traceArchRect2d(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const rx = w / 2;
  const ry = Math.min(h * 0.45, h);
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, ry);
  ctx.ellipse(rx, ry, rx, ry, 0, Math.PI, 0, false);
  ctx.lineTo(w, h);
  ctx.closePath();
}

function resolveShapeFill2d(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: StudioLayerStyle,
  fallbackColor: string
): { fill: string | CanvasGradient; useBgOpacity: boolean } {
  if (style.cardGradient && style.cardGradient.length >= 2) {
    const grad = createAngledLinearGradient2d(ctx, w, h, style.cardGradientAngle ?? 135);
    grad.addColorStop(0, style.cardGradient[0]);
    grad.addColorStop(1, style.cardGradient[1]);
    return { fill: grad, useBgOpacity: false };
  }
  return { fill: style.bgColor ?? fallbackColor, useBgOpacity: true };
}

function wrapLines2d(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const result: string[] = [];
  for (const para of text.split(/\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      result.push('');
      continue;
    }
    let line = '';
    for (const w of words) {
      const candidate = line ? `${line} ${w}` : w;
      if (ctx.measureText(candidate).width <= maxWidth || !line) {
        line = candidate;
      } else {
        result.push(line);
        line = w;
      }
    }
    if (line) result.push(line);
  }
  return result;
}

/**
 * Renders a published 9:16 StudioArt directly onto the Instagram Live 2D canvas
 * so it transmits natively inside the RTMPS stream and mirrors to the phone return preview.
 */
export function drawStudioArtOnLiveCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  art: StudioArt,
  options: {
    nowMs: number;
    startedAtMs: number;
    pixConfig?: PixOfferConfig;
    instagramConfig?: InstagramConfig;
    logoImg?: HTMLImageElement | null;
    themeBackdropImg?: HTMLImageElement | null;
    bgMediaImg?: HTMLImageElement | null;
    imageLayersMap?: Record<string, HTMLImageElement>;
    asOverlay?: boolean;
    transparentBackground?: boolean;
    /** When true (PNG/JPG static export), renders layers & background cleanly at resting pose */
    staticExport?: boolean;
  }
): void {
  const {
    nowMs,
    startedAtMs,
    pixConfig,
    instagramConfig,
    logoImg,
    themeBackdropImg,
    bgMediaImg,
    imageLayersMap,
    asOverlay,
    transparentBackground,
    staticExport,
  } = options;
  const elapsedSec = staticExport ? 0 : Math.max(0, (nowMs - startedAtMs) / 1000);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Background
  if (transparentBackground) {
    // Leave canvas alpha completely transparent for cutout PNG exports
  } else if (!asOverlay) {
    const bg = art.background;
    const bgAnimated = !staticExport && Boolean(bg.gradientAnimated);
    const bgBlurPx = Math.max(0, bg.blurPx ?? 0) * (width / 1080);

    ctx.save();
    if (bgBlurPx > 0 && 'filter' in ctx) {
      const padScale = 1 + Math.min(0.18, (bgBlurPx * 2.4) / Math.max(240, Math.min(width, height)));
      ctx.translate(width / 2, height / 2);
      ctx.scale(padScale, padScale);
      ctx.translate(-width / 2, -height / 2);
      ctx.filter = `blur(${bgBlurPx.toFixed(1)}px)`;
    }

    if (bg.kind === 'solid' || bg.kind === 'pattern') {
      ctx.fillStyle = bg.solidColor;
      ctx.fillRect(0, 0, width, height);
    } else if (bg.kind === 'mesh') {
      const [m1, m2, m3, m4] = bg.meshColors ?? [
        bg.gradientColors[0] || '#050b18',
        bg.gradientColors[1] || '#1d4ed8',
        bg.gradientColors[2] || '#7c3aed',
        '#090d16',
      ];
      ctx.fillStyle = m1;
      ctx.fillRect(0, 0, width, height);
      const drift = bgAnimated ? Math.sin(elapsedSec * 0.35) * width * 0.08 : 0;
      const blobs: Array<[number, number, number, string]> = [
        [width * 0.18 + drift, height * 0.2, width * 0.85, m2],
        [width * 0.84 - drift, height * 0.24, width * 0.8, m3],
        [width * 0.22 - drift * 0.5, height * 0.84, width * 0.82, m4],
      ];
      for (const [bx, by, br, col] of blobs) {
        const rg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
        rg.addColorStop(0, col);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, width, height);
      }
    } else if (bg.kind === 'gradient') {
      const [c1, c2, c3] = bg.gradientColors;
      const shift = bgAnimated ? Math.sin(elapsedSec * 0.4) * width * 0.12 : 0;
      let grad: CanvasGradient;
      if (bg.gradientStyle === 'radial') {
        grad = ctx.createRadialGradient(
          width * 0.5,
          height * 0.42,
          10,
          width * 0.5,
          height * 0.48,
          Math.max(width, height) * 0.92
        );
      } else if (bg.gradientStyle === 'conic' && typeof ctx.createConicGradient === 'function') {
        const startRad = (((bg.gradientAngle ?? 135) - 90) * Math.PI) / 180;
        grad = ctx.createConicGradient(startRad, width * 0.5, height * 0.5);
      } else {
        grad = createAngledLinearGradient2d(ctx, width, height, bg.gradientAngle ?? 135, shift);
      }
      grad.addColorStop(0, c1);
      grad.addColorStop(0.55, c2);
      grad.addColorStop(1, c3 ?? c2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Asymmetric procedural smoke/cloud lobes to eliminate flat plastic gradient banding
      const smokeLobes: Array<[number, number, number, string, number]> = [
        [0.24, 0.34, 0.68, c1, 0.72],
        [0.78, 0.26, 0.62, c2, 0.66],
        [0.58, 0.62, 0.74, c1, 0.48],
        [0.14, 0.78, 0.54, c2, 0.44],
        [0.88, 0.72, 0.52, c3 ?? c2, 0.55],
      ];
      for (const [lx, ly, lr, lcol, la] of smokeLobes) {
        const lg = ctx.createRadialGradient(
          width * lx,
          height * ly,
          4,
          width * lx,
          height * ly,
          Math.max(width, height) * lr
        );
        lg.addColorStop(0, hexToRgba2d(lcol, la));
        lg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(0, 0, width, height);
      }
    } else if (bg.kind === 'media' && bgMediaImg && bgMediaImg.naturalWidth > 0) {
      const bgAsset = getStudioAssetById(bg.mediaId);
      const fit = bg.mediaFit ?? 'cover';
      const scale =
        fit === 'contain'
          ? Math.min(width / bgMediaImg.naturalWidth, height / bgMediaImg.naturalHeight)
          : Math.max(width / bgMediaImg.naturalWidth, height / bgMediaImg.naturalHeight);
      const dw = bgMediaImg.naturalWidth * scale;
      const dh = bgMediaImg.naturalHeight * scale;
      let fx = 0.5;
      let fy = 0.5;
      if (bgAsset?.objectPosition) {
        const parts = bgAsset.objectPosition.trim().split(/\s+/);
        const px = parseFloat(parts[0] ?? '50');
        const py = parseFloat(parts[1] ?? '50');
        if (!Number.isNaN(px)) fx = Math.max(0, Math.min(1, px / 100));
        if (!Number.isNaN(py)) fy = Math.max(0, Math.min(1, py / 100));
      }
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      if (bgAsset?.photoFilter && 'filter' in ctx) {
        ctx.filter = bgAsset.photoFilter;
      }
      ctx.drawImage(bgMediaImg, (width - dw) * fx, (height - dh) * fy, dw, dh);
      ctx.restore();
    } else {
      const theme = getThemeById(bg.themeId);
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, theme.baseColor);
      grad.addColorStop(0.55, theme.midColor);
      grad.addColorStop(1, theme.glowColor);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      const resolvedBgImg = themeBackdropImg ?? loadCachedThemeBackdrop(theme.backdropImageUrl);
      if (resolvedBgImg && resolvedBgImg.naturalWidth > 0 && resolvedBgImg.naturalHeight > 0) {
        const coverScale = Math.max(
          width / resolvedBgImg.naturalWidth,
          height / resolvedBgImg.naturalHeight
        );
        const dw = resolvedBgImg.naturalWidth * coverScale;
        const dh = resolvedBgImg.naturalHeight * coverScale;
        let fx = 0.5;
        let fy = 0.5;
        if (theme.objectPosition) {
          const parts = theme.objectPosition.trim().split(/\s+/);
          const px = parseFloat(parts[0] ?? '50');
          const py = parseFloat(parts[1] ?? '50');
          if (!Number.isNaN(px)) fx = Math.max(0, Math.min(1, px / 100));
          if (!Number.isNaN(py)) fy = Math.max(0, Math.min(1, py / 100));
        }
        const dx = (width - dw) * fx;
        const dy = (height - dh) * fy;
        const keepNaturalColor = theme.effect === 'cross' || Boolean(theme.preserveColor);

        ctx.save();
        if (!keepNaturalColor) {
          ctx.filter = theme.minimal
            ? 'grayscale(0.75) contrast(1.1) brightness(0.42)'
            : 'grayscale(0.45) contrast(1.1) brightness(0.88)';
          ctx.globalAlpha = theme.minimal ? 0.56 : 1;
        } else if (theme.photoFilter && 'filter' in ctx) {
          ctx.filter = theme.photoFilter;
        }
        ctx.drawImage(resolvedBgImg, dx, dy, dw, dh);
        ctx.restore();

        if (!keepNaturalColor) {
          ctx.save();
          ctx.globalCompositeOperation = 'color';
          ctx.globalAlpha = theme.minimal ? 0.55 : 0.86;
          const tintGrad = ctx.createLinearGradient(0, 0, width, height);
          tintGrad.addColorStop(0, theme.midColor);
          tintGrad.addColorStop(0.58, theme.glowColor);
          tintGrad.addColorStop(1, theme.accentColor);
          ctx.fillStyle = tintGrad;
          ctx.fillRect(0, 0, width, height);
          ctx.restore();

          ctx.save();
          ctx.globalCompositeOperation = 'soft-light';
          ctx.globalAlpha = theme.minimal ? 0.36 : 0.78;
          const glowGrad = ctx.createRadialGradient(
            width * 0.5,
            height * 0.38,
            Math.min(width, height) * 0.04,
            width * 0.5,
            height * 0.38,
            Math.max(width, height) * 0.72
          );
          glowGrad.addColorStop(0, theme.accentColor);
          glowGrad.addColorStop(0.55, theme.glowColor);
          glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = glowGrad;
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }

        const themeVignette = ctx.createRadialGradient(
          width * 0.5,
          height * 0.46,
          Math.min(width, height) * 0.22,
          width * 0.5,
          height * 0.46,
          Math.max(width, height) * 0.72
        );
        themeVignette.addColorStop(0, 'rgba(0,0,0,0)');
        themeVignette.addColorStop(1, `${theme.baseColor}${theme.minimal ? 'ee' : 'b8'}`);
        ctx.fillStyle = themeVignette;
        ctx.fillRect(0, 0, width, height);
      }
    }
    ctx.restore();

    // Crisp vector SVG background pattern overlay (matching StudioArtCanvas)
    if (bg.patternId && bg.patternId !== 'none') {
      const patEntry = loadCachedPatternImg(bg.patternId, bg.patternColor ?? '#ffffff');
      if (patEntry) {
        const patOpacity = Math.max(0, Math.min(1, bg.patternOpacity ?? 0.14));
        const patScale = Math.max(0.4, Math.min(3, bg.patternScale ?? 1)) * (width / 1080);
        const tilePx = Math.max(8, patEntry.tileSize * patScale);
        ctx.save();
        ctx.globalAlpha = patOpacity;
        const pattern = ctx.createPattern(patEntry.img, 'repeat');
        if (pattern && typeof pattern.setTransform === 'function' && typeof DOMMatrix !== 'undefined') {
          pattern.setTransform(new DOMMatrix().scale(patScale, patScale));
          ctx.fillStyle = pattern;
          ctx.fillRect(0, 0, width, height);
        } else {
          for (let py = 0; py < height; py += tilePx) {
            for (let px = 0; px < width; px += tilePx) {
              ctx.drawImage(patEntry.img, px, py, tilePx, tilePx);
            }
          }
        }
        ctx.restore();
      }
    }

    // Subtle atmosphere halo / particles on 2D Live canvas
    if (bg.overlayEffect && bg.overlayEffect !== 'none') {
      const inten = Math.max(0, Math.min(1, bg.overlayIntensity ?? 0.6));
      const ocol = bg.overlayColor || '#fbbf24';
      ctx.save();
      ctx.globalAlpha = inten * 0.55;
      if (bg.overlayEffect === 'gold-dust' || bg.overlayEffect === 'embers' || bg.overlayEffect === 'twinkling-stars' || bg.overlayEffect === 'snow-petals') {
        ctx.fillStyle = ocol;
        for (let i = 0; i < 18; i++) {
          const px = ((i * 73 + 17) % 100) * 0.01 * width;
          const dir = bg.overlayEffect === 'snow-petals' ? 1 : -1;
          const speed = bg.overlayEffect === 'twinkling-stars' ? 0 : 28 + (i % 5) * 12;
          const py =
            (((i * 59 + 11) % 100) * 0.01 * height + dir * elapsedSec * speed + height * 10) % height;
          const r = 2 + (i % 4);
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const rg = ctx.createRadialGradient(width * 0.5, height * 0.35, 10, width * 0.5, height * 0.45, width * 0.75);
        rg.addColorStop(0, ocol);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    }

    if ((bg.vignetteStrength ?? 0) > 0) {
      const vg = ctx.createRadialGradient(width / 2, height / 2, width * 0.25, width / 2, height / 2, Math.max(width, height) * 0.75);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, (bg.vignetteStrength ?? 0) * 0.8)})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, width, height);
    }

    if (bg.scrimOpacity > 0) {
      ctx.fillStyle = `rgba(0,0,0,${Math.max(0, Math.min(0.85, bg.scrimOpacity))})`;
      ctx.fillRect(0, 0, width, height);
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, width, height);
  }

  const ordered = [...art.layers].sort((a, b) => a.zIndex - b.zIndex);

  for (const layer of ordered) {
    if (!layer.visible) continue;
    let x = (layer.x / 100) * width;
    let y = (layer.y / 100) * height;
    const w = (layer.width / 100) * width;
    const h = (layer.height / 100) * height;
    let alpha = layer.opacity;
    let scale = 1;
    let extraRot = 0;

    if (!staticExport) {
      // Gentle live loop transforms
      const phase = (elapsedSec / Math.max(1.2, layer.anim.loopDurationSec)) * Math.PI * 2;
      if (layer.anim.loop === 'float') y += Math.sin(phase) * 8;
      if (layer.anim.loop === 'float-wide') y += Math.sin(phase) * 14;
      if (layer.anim.loop === 'pulse' || layer.anim.loop === 'flash-soft') alpha *= 0.82 + Math.sin(phase) * 0.18;
      if (layer.anim.loop === 'breathe' || layer.anim.loop === 'heartbeat') scale = 1 + Math.sin(phase) * 0.035;
      if (layer.anim.loop === 'drift' || layer.anim.loop === 'pan-x') x += Math.sin(phase) * 8;
      if (layer.anim.loop === 'sway') extraRot = Math.sin(phase) * 2;
      if (layer.anim.loop === 'pendulum') extraRot = Math.sin(phase) * 4.5;
      if (layer.anim.loop === 'spin-slow') extraRot = (elapsedSec / Math.max(2, layer.anim.loopDurationSec)) * 360;
      if (layer.anim.loop === 'spin-reverse') extraRot = -(elapsedSec / Math.max(2, layer.anim.loopDurationSec)) * 360;
      if (layer.anim.loop === 'bounce-soft') y -= Math.abs(Math.sin(phase)) * 10;

      // Entrance fade-in
      const delaySec = layer.anim.entranceDelayMs / 1000;
      const durSec = Math.max(0.1, layer.anim.entranceDurationMs / 1000);
      if (layer.anim.entrance !== 'none' && elapsedSec < delaySec + durSec) {
        const t = Math.max(0, Math.min(1, (elapsedSec - delaySec) / durSec));
        alpha *= t;
        if (layer.anim.entrance === 'rise' || layer.anim.entrance === 'blur-rise' || layer.anim.entrance === 'slide-up-big') {
          y += (1 - t) * 24;
        } else if (layer.anim.entrance === 'drop' || layer.anim.entrance === 'slide-down-big') {
          y -= (1 - t) * 24;
        } else if (layer.anim.entrance === 'slide-left') {
          x -= (1 - t) * 28;
        } else if (layer.anim.entrance === 'slide-right') {
          x += (1 - t) * 28;
        } else if (layer.anim.entrance === 'zoom' || layer.anim.entrance === 'pop' || layer.anim.entrance === 'bounce-in') {
          scale *= 0.85 + 0.15 * t;
        }
      }
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    if (layer.style.blendMode && layer.style.blendMode !== 'normal') {
      ctx.globalCompositeOperation = mapBlendToComposite(layer.style.blendMode);
    }
    const exportScale = width / 1080;
    const filterParts: string[] = [];
    if (typeof layer.style.filterBrightness === 'number' && layer.style.filterBrightness !== 1) {
      filterParts.push(`brightness(${layer.style.filterBrightness})`);
    }
    if (typeof layer.style.filterContrast === 'number' && layer.style.filterContrast !== 1) {
      filterParts.push(`contrast(${layer.style.filterContrast})`);
    }
    if (typeof layer.style.filterSaturate === 'number' && layer.style.filterSaturate !== 1) {
      filterParts.push(`saturate(${layer.style.filterSaturate})`);
    }
    if (typeof layer.style.filterHue === 'number' && layer.style.filterHue !== 0) {
      filterParts.push(`hue-rotate(${layer.style.filterHue}deg)`);
    }
    if (typeof layer.style.filterBlur === 'number' && layer.style.filterBlur > 0) {
      filterParts.push(`blur(${(layer.style.filterBlur * exportScale).toFixed(2)}px)`);
    }
    if (filterParts.length > 0 && 'filter' in ctx) {
      ctx.filter = filterParts.join(' ');
    }
    ctx.translate(x + w / 2, y + h / 2);
    const totalRot = (layer.rotation || 0) + extraRot;
    if (totalRot) ctx.rotate((totalRot * Math.PI) / 180);
    const fx = layer.flipX ? -1 : 1;
    const fy = layer.flipY ? -1 : 1;
    if (scale !== 1 || fx !== 1 || fy !== 1) ctx.scale(scale * fx, scale * fy);
    ctx.translate(-w / 2, -h / 2);

    const radius = ((layer.style.borderRadius ?? 0) / 1000) * width;
    const fontFamily = resolveStudioFontCss(layer.style.fontFamily);

    if (layer.kind === 'graphic' && layer.graphicId) {
      const col = layer.style.color ?? '#fbbf24';
      const [g1, g2] = layer.style.graphicGradient ?? [col, '#ffffff'];
      const gImg = loadCachedGraphicImg(
        layer.graphicId,
        col,
        layer.style.graphicFillMode ?? 'solid',
        g1,
        g2,
        layer.style.graphicStrokeWidth ?? 3
      );
      if (gImg) {
        ctx.drawImage(gImg, 0, 0, w, h);
      }
    } else if (layer.kind === 'shape') {
      const variant = layer.style.shapeVariant ?? 'rect';
      const strokeColor = layer.style.borderColor ?? '#ffffff';
      const isOutline =
        variant === 'ring' ||
        variant === 'rect-outline' ||
        variant === 'square-outline' ||
        variant === 'rounded-outline' ||
        variant === 'pill-outline' ||
        variant === 'arch-outline' ||
        variant === 'triangle-outline' ||
        variant === 'diamond-outline' ||
        variant === 'hexagon-outline' ||
        variant === 'double-frame' ||
        variant === 'corner-frame';

      if (variant === 'line') {
        const shapeFill = resolveShapeFill2d(ctx, w, h, layer.style, '#60a5fa');
        ctx.save();
        if (shapeFill.useBgOpacity) ctx.globalAlpha *= layer.style.bgOpacity ?? 1;
        ctx.fillStyle = shapeFill.fill;
        drawRoundedRect2d(ctx, 0, 0, w, h, h / 2);
        ctx.fill();
        ctx.restore();
      } else if (variant === 'corner-frame') {
        const bw = Math.max(1, (layer.style.borderWidth ?? 4) * exportScale);
        const legX = w * 0.18;
        const legY = h * 0.18;
        const pad = bw * 0.5;
        ctx.save();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = bw;
        ctx.lineCap = 'square';
        ctx.lineJoin = 'miter';
        ctx.beginPath();
        // Top-left
        ctx.moveTo(pad, pad + legY);
        ctx.lineTo(pad, pad);
        ctx.lineTo(pad + legX, pad);
        // Top-right
        ctx.moveTo(w - pad - legX, pad);
        ctx.lineTo(w - pad, pad);
        ctx.lineTo(w - pad, pad + legY);
        // Bottom-right
        ctx.moveTo(w - pad, h - pad - legY);
        ctx.lineTo(w - pad, h - pad);
        ctx.lineTo(w - pad - legX, h - pad);
        // Bottom-left
        ctx.moveTo(pad + legX, h - pad);
        ctx.lineTo(pad, h - pad);
        ctx.lineTo(pad, h - pad - legY);
        ctx.stroke();
        ctx.restore();
      } else if (variant === 'ring' || variant === 'circle') {
        if (variant === 'circle') {
          const shapeFill = resolveShapeFill2d(ctx, w, h, layer.style, 'rgba(59,130,246,0.35)');
          ctx.save();
          if (shapeFill.useBgOpacity) ctx.globalAlpha *= layer.style.bgOpacity ?? 0.45;
          ctx.beginPath();
          ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
          ctx.fillStyle = shapeFill.fill;
          ctx.fill();
          ctx.restore();
        }
        if ((layer.style.borderWidth ?? 0) > 0 || variant === 'ring') {
          ctx.beginPath();
          ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = Math.max(1, (layer.style.borderWidth ?? 4) * exportScale);
          ctx.stroke();
        }
      } else {
        const isPoly =
          variant === 'diamond' ||
          variant === 'diamond-outline' ||
          variant === 'triangle' ||
          variant === 'triangle-outline' ||
          variant === 'pentagon' ||
          variant === 'hexagon' ||
          variant === 'hexagon-outline' ||
          variant === 'octagon' ||
          variant === 'star' ||
          variant === 'cross' ||
          variant === 'ribbon';
        const isArch = variant === 'arch' || variant === 'arch-outline';
        const boxRadius =
          variant === 'pill-frame' || variant === 'pill-outline'
            ? Math.min(w, h) / 2
            : variant === 'square' || variant === 'square-outline' || variant === 'rect-outline'
              ? 0
              : radius || (variant === 'rounded-outline' ? 24 * exportScale : 18 * exportScale);
        const traceShape = () => {
          if (isPoly) {
            traceShapePolygon2d(ctx, variant, w, h);
          } else if (isArch) {
            traceArchRect2d(ctx, w, h);
          } else {
            drawRoundedRect2d(ctx, 0, 0, w, h, boxRadius);
          }
        };
        if (layer.style.backdropBlurPx && layer.style.backdropBlurPx > 0 && !isPoly) {
          drawBackdropBlur2d(ctx, w, h, boxRadius, layer.style.backdropBlurPx * exportScale);
        }
        if (!isOutline) {
          const shapeFill = resolveShapeFill2d(ctx, w, h, layer.style, '#0f172a');
          ctx.save();
          applyBoxShadow2d(
            ctx,
            layer.style.boxShadow ? '0 18px 50px rgba(0,0,0,0.42)' : undefined,
            exportScale
          );
          traceShape();
          ctx.fillStyle = shapeFill.fill;
          if (shapeFill.useBgOpacity) ctx.globalAlpha *= layer.style.bgOpacity ?? 0.45;
          ctx.fill();
          ctx.restore();
        }
        if ((layer.style.borderWidth ?? 0) > 0 || isOutline) {
          const bw = Math.max(1, (layer.style.borderWidth ?? (isOutline ? 4 : 1)) * exportScale);
          ctx.save();
          ctx.strokeStyle = isOutline ? strokeColor : (layer.style.borderColor ?? 'rgba(255,255,255,0.25)');
          ctx.lineWidth = bw;
          ctx.lineJoin = 'round';
          traceShape();
          ctx.stroke();
          if (variant === 'double-frame') {
            const inset = Math.max(6 * exportScale, bw * 2.4);
            ctx.lineWidth = Math.max(1, bw * 0.6);
            if (w > inset * 2.5 && h > inset * 2.5) {
              drawRoundedRect2d(ctx, inset, inset, w - inset * 2, h - inset * 2, Math.max(0, boxRadius - inset * 0.5));
              ctx.stroke();
            }
          }
          ctx.restore();
        }
      }
    } else if (layer.kind === 'badge') {
      if (layer.badgeShape === 'orbital-seal') {
        const cx = w / 2;
        const cy = h / 2;
        const outerR = Math.min(w, h) / 2;
        const baseHex = layer.style.bgColor ?? '#b38938';
        const textCol = layer.style.color ?? '#fffbeb';
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.58)';
        ctx.shadowBlur = 24 * exportScale;
        ctx.shadowOffsetY = 10 * exportScale;
        const outerGrad = ctx.createRadialGradient(
          cx - outerR * 0.3,
          cy - outerR * 0.35,
          outerR * 0.08,
          cx,
          cy,
          outerR
        );
        outerGrad.addColorStop(0, shadeHex(baseHex, 0.35));
        outerGrad.addColorStop(0.55, baseHex);
        outerGrad.addColorStop(1, shadeHex(baseHex, -0.45));
        ctx.beginPath();
        ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
        ctx.fillStyle = outerGrad;
        ctx.fill();
        ctx.restore();

        // Recessed inner medallion
        const innerR = outerR * 0.54;
        ctx.save();
        const innerGrad = ctx.createRadialGradient(
          cx - innerR * 0.25,
          cy - innerR * 0.25,
          innerR * 0.1,
          cx,
          cy,
          innerR
        );
        innerGrad.addColorStop(0, shadeHex(baseHex, 0.1));
        innerGrad.addColorStop(1, shadeHex(baseHex, -0.42));
        ctx.beginPath();
        ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
        ctx.fillStyle = innerGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = Math.max(1, 1.5 * exportScale);
        ctx.stroke();
        ctx.restore();

        // Curved text around seal perimeter
        const ringBase = ((layer.text ?? 'AVISO ESPECIAL').trim() || 'AVISO ESPECIAL').toUpperCase();
        const ringText = `${ringBase}  •  ${ringBase}  •  `;
        const textR = outerR * 0.74;
        const ringFs = Math.max(9 * exportScale, outerR * 0.16);
        ctx.save();
        ctx.font = `${layer.style.fontWeight ?? 700} ${ringFs}px ${fontFamily}`;
        ctx.fillStyle = textCol;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 3 * exportScale;
        const step = (Math.PI * 2) / Math.max(1, ringText.length);
        for (let i = 0; i < ringText.length; i++) {
          const angle = -Math.PI / 2 + i * step;
          ctx.save();
          ctx.translate(cx + Math.cos(angle) * textR, cy + Math.sin(angle) * textR);
          ctx.rotate(angle + Math.PI / 2);
          ctx.fillText(ringText[i], 0, 0);
          ctx.restore();
        }
        ctx.restore();

        // Center text
        const centerLabel = (layer.badgeCenterText ?? '✦').toUpperCase();
        const centerFs = Math.max(11 * exportScale, outerR * 0.25);
        ctx.save();
        ctx.font = `800 ${centerFs}px ${resolveStudioFontCss(layer.style.fontFamily ?? 'classic')}`;
        ctx.fillStyle = textCol;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.55)';
        ctx.shadowBlur = 6 * exportScale;
        ctx.fillText(centerLabel, cx, cy, innerR * 1.7);
        ctx.restore();
      } else {
        if (layer.style.backdropBlurPx && layer.style.backdropBlurPx > 0) {
          drawBackdropBlur2d(ctx, w, h, h / 2, layer.style.backdropBlurPx * exportScale);
        }
        if ((layer.style.bgOpacity ?? 0.24) > 0) {
          ctx.save();
          applyBoxShadow2d(
            ctx,
            layer.style.boxShadow ? '0 16px 46px rgba(0,0,0,0.32)' : undefined,
            exportScale
          );
          drawRoundedRect2d(ctx, 0, 0, w, h, h / 2);
          ctx.globalAlpha *= layer.style.bgOpacity ?? 0.24;
          ctx.fillStyle = layer.style.bgColor ?? '#1d4ed8';
          ctx.fill();
          ctx.restore();
        }
        if ((layer.style.borderWidth ?? 0) > 0) {
          drawRoundedRect2d(ctx, 0, 0, w, h, h / 2);
          ctx.strokeStyle = layer.style.borderColor ?? 'rgba(255,255,255,0.35)';
          ctx.lineWidth = (layer.style.borderWidth ?? 1) * exportScale;
          ctx.stroke();
        }
        const fs = ((layer.style.fontSizeCqw ?? 3) / 100) * width;
        ctx.font = `${layer.style.fontWeight ?? 700} ${fs}px ${fontFamily}`;
        ctx.fillStyle = layer.style.color ?? '#bfdbfe';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const label = layer.style.uppercase ? (layer.text ?? '').toUpperCase() : layer.text ?? '';
        ctx.fillText(label, w / 2, h / 2, w - 16);
      }
    } else if (layer.kind === 'text') {
      // Optional container card background & border on text layers (matches StudioArtCanvas)
      if ((layer.style.bgOpacity ?? 0) > 0) {
        ctx.save();
        drawRoundedRect2d(ctx, 0, 0, w, h, radius);
        ctx.globalAlpha *= layer.style.bgOpacity ?? 0.5;
        ctx.fillStyle = layer.style.bgColor ?? '#0f172a';
        ctx.fill();
        ctx.restore();
      }
      if ((layer.style.borderWidth ?? 0) > 0) {
        ctx.save();
        drawRoundedRect2d(ctx, 0, 0, w, h, radius);
        ctx.strokeStyle = layer.style.borderColor ?? 'rgba(255,255,255,0.2)';
        ctx.lineWidth = (layer.style.borderWidth ?? 1) * exportScale;
        ctx.stroke();
        ctx.restore();
      }

      const padPx = Math.max(0, ((layer.style.paddingCqw ?? 0) / 100) * width);
      const innerW = Math.max(8, w - padPx * 2);
      const innerH = Math.max(8, h - padPx * 2);

      const fs = ((layer.style.fontSizeCqw ?? 5) / 100) * width;
      const weight = layer.style.fontWeight ?? 700;
      const italic = layer.style.italic ? 'italic ' : '';
      ctx.font = `${italic}${weight} ${fs}px ${fontFamily}`;
      if ('letterSpacing' in ctx && typeof layer.style.letterSpacingEm === 'number' && layer.style.letterSpacingEm !== 0) {
        (ctx as unknown as { letterSpacing: string }).letterSpacing = `${(layer.style.letterSpacingEm * fs).toFixed(2)}px`;
      }
      if ('wordSpacing' in ctx && typeof layer.style.wordSpacingEm === 'number') {
        (ctx as unknown as { wordSpacing: string }).wordSpacing = `${(layer.style.wordSpacingEm * fs).toFixed(2)}px`;
      }
      const align = layer.style.textAlign ?? 'center';
      ctx.textAlign = align;
      ctx.textBaseline = 'top';

      const hasAccentRuns = hasTextAccentRuns(layer.style);
      const raw = layer.style.uppercase ? (layer.text ?? '').toUpperCase() : layer.text ?? '';
      const accentLines: StudioTextSegment[][] | null = hasAccentRuns
        ? splitSegmentsByNewline(buildStyledTextSegments(layer.text ?? '', layer.style))
        : null;
      const isBlockJustify = !hasAccentRuns && Boolean(layer.style.textBlockJustify && raw.includes('\n'));
      const lines = accentLines
        ? accentLines.map((segs) => segs.map((s) => s.text).join(''))
        : isBlockJustify
          ? raw.split('\n').filter((l) => l.trim().length > 0)
          : layer.style.noWrap
            ? raw.split('\n')
            : wrapLines2d(ctx, raw, innerW);
      const blockSizesPx = isBlockJustify
        ? computeBlockJustifiedSizesPx({
            lines,
            targetWidthPx: innerW,
            fontCss: fontFamily,
            fontWeight: weight,
            italic: layer.style.italic,
            letterSpacingEm: layer.style.letterSpacingEm ?? 0.01,
            minPx: Math.max(12, width * 0.02),
            maxPx: width * 0.28,
          })
        : lines.map(() => fs);
      const lineHeightsPx = blockSizesPx.map((sz) => sz * (layer.style.lineHeight ?? (isBlockJustify ? 0.86 : 1.18)));
      const lh = fs * (layer.style.lineHeight ?? 1.18);
      const totalH = isBlockJustify
        ? lineHeightsPx.reduce((acc, v) => acc + v, 0)
        : lines.length * lh;
      const startY = padPx + (innerH - totalH) / 2;
      const tx = align === 'left' ? padPx : align === 'right' ? w - padPx : w / 2;

      // Optional highlight bar behind text
      if (
        layer.style.textHighlightEnabled !== false &&
        layer.style.textHighlightOpacity &&
        layer.style.textHighlightOpacity > 0 &&
        layer.style.textHighlightColor
      ) {
        ctx.save();
        ctx.globalAlpha *= layer.style.textHighlightOpacity;
        ctx.fillStyle = layer.style.textHighlightColor;
        const padX = (layer.style.textHighlightPad ?? 0.34) * fs;
        const padY = (layer.style.textHighlightPadY ?? 0.08) * fs;
        const rad = (layer.style.textHighlightRadius ?? 0.16) * fs;
        lines.forEach((line, i) => {
          const tw = Math.min(innerW, ctx.measureText(line).width + padX * 2);
          const rx = align === 'left' ? padPx : align === 'right' ? w - padPx - tw : padPx + (innerW - tw) / 2;
          drawRoundedRect2d(ctx, rx, startY + i * lh - padY, tw, fs * 1.02 + padY * 2, rad);
          ctx.fill();
        });
        ctx.restore();
      }

      const metal = getStudioMetalSpec(layer.style.textMetalStyle);
      const gradColors = metal ? metal.gradientStops : layer.style.textGradient;
      const hasCustomShadow =
        typeof layer.style.textShadowOffsetX === 'number' ||
        typeof layer.style.textShadowOffsetY === 'number' ||
        typeof layer.style.textShadowBlur === 'number' ||
        typeof layer.style.textShadowColor === 'string' ||
        typeof layer.style.textShadowOpacity === 'number';

      if (hasCustomShadow) {
        const scalePx = width / 1080;
        ctx.shadowColor = hexToRgba2d(
          layer.style.textShadowColor ?? '#000000',
          layer.style.textShadowOpacity ?? 0.65
        );
        ctx.shadowBlur = Math.max(0, (layer.style.textShadowBlur ?? 16) * scalePx);
        ctx.shadowOffsetX = (layer.style.textShadowOffsetX ?? 0) * scalePx;
        ctx.shadowOffsetY = (layer.style.textShadowOffsetY ?? 4) * scalePx;
      } else if (layer.style.textShadowStyle === 'neon' || (layer.style.textGlowSize && layer.style.textGlowSize > 0)) {
        ctx.shadowColor = layer.style.textGlowColor ?? metal?.glowColor ?? '#22d3ee';
        ctx.shadowBlur = Math.max(12, (layer.style.textGlowSize ?? 20) * (width / 1080));
      } else if (metal || layer.style.textShadow || (layer.style.textShadowStyle && layer.style.textShadowStyle !== 'none')) {
        const sc = width / 1080;
        const isDeep = layer.style.textShadowStyle === 'deep';
        ctx.shadowColor = isDeep ? 'rgba(0,0,0,0.92)' : 'rgba(0,0,0,0.72)';
        ctx.shadowBlur = layer.style.textShadowStyle === 'hard' ? 0 : (isDeep ? 26 : 18) * sc;
        if (isDeep) {
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 8 * sc;
        } else if (metal || layer.style.textShadowStyle === 'hard' || layer.style.textShadowStyle === '3d') {
          ctx.shadowOffsetX = 4 * sc;
          ctx.shadowOffsetY = 4 * sc;
        }
      }

      let resolvedFill: string | CanvasGradient = layer.style.color ?? '#ffffff';
      if (gradColors && gradColors.length >= 2) {
        const angleDeg = metal ? metal.angle : layer.style.textGradientAngle ?? 180;
        const rad = ((angleDeg - 90) * Math.PI) / 180;
        const boxH = Math.max(lh, totalH);
        const cx = w / 2;
        const cy = startY + boxH / 2;
        const dx = Math.cos(rad) * (w * 0.5);
        const dy = Math.sin(rad) * (boxH * 0.5);
        const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
        gradColors.forEach((col, gIdx) => {
          grad.addColorStop(gIdx / Math.max(1, gradColors.length - 1), col);
        });
        resolvedFill = grad;
      }
      ctx.fillStyle = resolvedFill;

      const strokeW = layer.style.textStrokeWidth ?? 0;
      const curveVal = layer.style.textCurve ?? 0;
      const isCircleCurve = layer.style.textCurveMode === 'circle';
      const textEffect = layer.style.textEffect ?? 'none';
      const effThick = Math.max(1, Math.min(10, layer.style.textEffectThickness ?? 3));
      const effOffPx = Math.max(1, Math.min(15, layer.style.textEffectOffset ?? 6)) * fs * 0.015;
      const baseColor =
        layer.style.color && layer.style.color !== 'transparent' ? layer.style.color : '#ffffff';
      const effColor =
        layer.style.textEffectColor ??
        (textEffect === 'glitch' ? '#ff006e' : textEffect === 'splice' ? '#38bdf8' : baseColor);

      if (isCircleCurve || Math.abs(curveVal) >= 2) {
        // Reset canvas letterSpacing because curved glyph layout applies letterSpacingPx explicitly per glyph
        if ('letterSpacing' in ctx) {
          (ctx as unknown as { letterSpacing: string }).letterSpacing = '0px';
        }
        const baseCurvedOpts: Omit<CurvedDrawOptions, 'allowSegmentColor'> = {
          letterSpacingPx: (layer.style.letterSpacingEm ?? 0) * fs,
          wordSpacingPx: (layer.style.wordSpacingEm ?? 0) * fs,
          lineHeight: layer.style.lineHeight ?? 1.15,
          baseFontCss: fontFamily,
          italicPrefix: italic,
          weight,
          accentLines,
        };
        const curveRenderer = isCircleCurve
          ? (
              c2d: CanvasRenderingContext2D,
              str: string,
              sw: number,
              sc: string,
              fill: string | CanvasGradient,
              allowSegColor: boolean
            ) =>
              drawCircularText2d(
                c2d,
                str,
                w,
                h,
                layer.style.textCurveRadius ?? 42,
                curveVal,
                sw,
                sc,
                fs,
                fill,
                { ...baseCurvedOpts, allowSegmentColor: allowSegColor }
              )
          : (
              c2d: CanvasRenderingContext2D,
              str: string,
              sw: number,
              sc: string,
              fill: string | CanvasGradient,
              allowSegColor: boolean
            ) =>
              drawCurvedText2d(c2d, str, w, h, curveVal, sw, sc, fs, fill, {
                ...baseCurvedOpts,
                allowSegmentColor: allowSegColor,
              });

        if (metal) {
          ctx.save();
          ctx.translate(fs * 0.035, fs * 0.045);
          curveRenderer(ctx, raw, 0, metal.strokeColor, metal.extrudeColor, false);
          ctx.restore();
        }
        if (textEffect === 'splice') {
          ctx.save();
          ctx.translate(effOffPx, effOffPx);
          curveRenderer(ctx, raw, 0, '#000', effColor, false);
          ctx.restore();
        } else if (textEffect === 'echo') {
          ctx.save();
          ctx.globalAlpha *= 0.26;
          ctx.translate(effOffPx * 2, effOffPx * 2);
          curveRenderer(ctx, raw, 0, '#000', effColor, false);
          ctx.restore();
          ctx.save();
          ctx.globalAlpha *= 0.54;
          ctx.translate(effOffPx, effOffPx);
          curveRenderer(ctx, raw, 0, '#000', effColor, false);
          ctx.restore();
        } else if (textEffect === 'glitch') {
          ctx.save();
          ctx.globalAlpha *= 0.88;
          ctx.translate(-effOffPx, -effOffPx * 0.4);
          curveRenderer(ctx, raw, 0, '#000', '#00f5ff', false);
          ctx.restore();
          ctx.save();
          ctx.globalAlpha *= 0.88;
          ctx.translate(effOffPx, effOffPx * 0.4);
          curveRenderer(ctx, raw, 0, '#000', effColor, false);
          ctx.restore();
        }
        curveRenderer(
          ctx,
          raw,
          textEffect === 'hollow' || textEffect === 'splice'
            ? effThick * 0.7
            : strokeW > 0
              ? strokeW
              : metal
                ? 0.45
                : 0,
          textEffect === 'hollow' || textEffect === 'splice'
            ? baseColor
            : strokeW > 0
              ? layer.style.textStrokeColor ?? '#09090b'
              : metal?.strokeColor ?? '#09090b',
          textEffect === 'hollow' || textEffect === 'splice' ? 'transparent' : resolvedFill,
          textEffect !== 'hollow' && textEffect !== 'splice'
        );
      } else {
        let runningY = startY;
        lines.forEach((line, i) => {
          const lineFs = blockSizesPx[i] ?? fs;
          const lineH = lineHeightsPx[i] ?? lh;
          const ly = isBlockJustify ? runningY : startY + i * lh;
          if (isBlockJustify) {
            ctx.font = `${italic}${weight} ${lineFs}px ${fontFamily}`;
            runningY += lineH;
          }

          const segsForLine = accentLines ? accentLines[i] ?? [] : null;
          const drawLinePass = (
            mode: 'fill' | 'stroke',
            offsetX: number,
            offsetY: number,
            fillOrStroke: string | CanvasGradient,
            allowSegmentColor: boolean
          ) => {
            if (!segsForLine) {
              const maxTextW = layer.style.noWrap ? undefined : innerW;
              if (mode === 'stroke') {
                ctx.strokeStyle = fillOrStroke;
                if (maxTextW !== undefined) ctx.strokeText(line, tx + offsetX, ly + offsetY, maxTextW);
                else ctx.strokeText(line, tx + offsetX, ly + offsetY);
              } else {
                ctx.fillStyle = fillOrStroke;
                if (maxTextW !== undefined) ctx.fillText(line, tx + offsetX, ly + offsetY, maxTextW);
                else ctx.fillText(line, tx + offsetX, ly + offsetY);
              }
              return;
            }
            const widths = segsForLine.map((seg) => {
              const segFont = seg.fontFamily ? resolveStudioFontCss(seg.fontFamily) : fontFamily;
              ctx.font = `${italic}${weight} ${lineFs}px ${segFont}`;
              return ctx.measureText(seg.text).width;
            });
            const totalW = widths.reduce((sum, v) => sum + v, 0);
            const fitScale = !layer.style.noWrap && totalW > innerW && totalW > 0 ? innerW / totalW : 1;
            const renderedW = totalW * fitScale;
            const startX =
              align === 'left'
                ? padPx
                : align === 'right'
                  ? w - padPx - renderedW
                  : padPx + (innerW - renderedW) / 2;

            ctx.save();
            ctx.textAlign = 'left';
            ctx.translate(startX + offsetX, ly + offsetY);
            if (fitScale !== 1) {
              ctx.scale(fitScale, 1);
            }
            let curX = 0;
            segsForLine.forEach((seg, sIdx) => {
              const segFont = seg.fontFamily ? resolveStudioFontCss(seg.fontFamily) : fontFamily;
              ctx.font = `${italic}${weight} ${lineFs}px ${segFont}`;
              if (mode === 'stroke') {
                ctx.strokeStyle = fillOrStroke;
                ctx.strokeText(seg.text, curX, 0);
              } else {
                ctx.fillStyle = allowSegmentColor && seg.color ? seg.color : fillOrStroke;
                ctx.fillText(seg.text, curX, 0);
              }
              curX += widths[sIdx];
            });
            ctx.restore();
          };

          // Back 3D metallic extrusion pass when metal or gradient + 3D shadow
          if (
            textEffect === 'none' &&
            (metal || (gradColors && (layer.style.textShadowStyle === '3d' || layer.style.textShadowStyle === 'long' || layer.style.textShadowStyle === 'hard')))
          ) {
            const extCol = metal?.extrudeColor ?? '#09090b';
            ctx.save();
            const steps = metal ? 3 : layer.style.textShadowStyle === 'long' ? 4 : 2;
            const stepPx = Math.max(1.2, fs * 0.016);
            for (let s = steps; s >= 1; s--) {
              drawLinePass('fill', s * stepPx, s * stepPx, extCol, false);
            }
            ctx.restore();
          }

          // Back-pass Canva signature effects
          if (textEffect === 'splice') {
            ctx.save();
            ctx.shadowBlur = 0;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
            drawLinePass('fill', effOffPx, effOffPx, effColor, false);
            ctx.restore();
          } else if (textEffect === 'echo') {
            ctx.save();
            ctx.shadowBlur = 0;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
            ctx.globalAlpha *= 0.26;
            drawLinePass('fill', effOffPx * 2, effOffPx * 2, effColor, false);
            ctx.restore();

            ctx.save();
            ctx.shadowBlur = 0;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
            ctx.globalAlpha *= 0.54;
            drawLinePass('fill', effOffPx, effOffPx, effColor, false);
            ctx.restore();
          } else if (textEffect === 'glitch') {
            ctx.save();
            ctx.shadowBlur = 0;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
            ctx.globalAlpha *= 0.88;
            drawLinePass('fill', -effOffPx, -effOffPx * 0.4, '#00f5ff', false);
            drawLinePass('fill', effOffPx, effOffPx * 0.4, effColor, false);
            ctx.restore();
          }

          if (textEffect === 'hollow' || textEffect === 'splice') {
            ctx.save();
            ctx.lineWidth = Math.max(1.5, effThick * fs * 0.028);
            ctx.lineJoin = 'round';
            drawLinePass('stroke', 0, 0, baseColor, false);
            ctx.restore();
          } else {
            if (strokeW > 0 || metal) {
              ctx.save();
              ctx.shadowBlur = 0;
              ctx.shadowOffsetX = 0;
              ctx.shadowOffsetY = 0;
              const strokeCol = strokeW > 0 ? layer.style.textStrokeColor ?? '#09090b' : metal!.strokeColor;
              ctx.lineWidth = strokeW > 0 ? Math.max(1.5, strokeW * fs * 0.045) : Math.max(1, fs * 0.024);
              ctx.lineJoin = 'round';
              drawLinePass('stroke', 0, 0, strokeCol, false);
              ctx.restore();
            }
            if (layer.style.color !== 'transparent' || (gradColors && gradColors.length >= 2)) {
              const isDeepCinema =
                textEffect === 'none' &&
                !metal &&
                !hasCustomShadow &&
                layer.style.textShadowStyle === 'deep' &&
                Boolean(gradColors && gradColors.length >= 2);
              if (isDeepCinema && gradColors) {
                const sc = width / 1080;
                const bloomCol = layer.style.textGlowColor ?? gradColors[1] ?? gradColors[0];
                // Stage 1: Wide ambient shadow
                ctx.save();
                ctx.shadowColor = 'rgba(0,0,0,0.75)';
                ctx.shadowBlur = 45 * sc;
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 12 * sc;
                drawLinePass('fill', 0, 0, resolvedFill, true);
                ctx.restore();
                // Stage 2: Tight contact shadow
                ctx.save();
                ctx.shadowColor = 'rgba(0,0,0,0.85)';
                ctx.shadowBlur = 10 * sc;
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 6 * sc;
                drawLinePass('fill', 0, 0, resolvedFill, true);
                ctx.restore();
                // Stage 3: Soft colored ambient bloom / emission
                ctx.save();
                ctx.shadowColor = hexToRgba2d(bloomCol, 0.36);
                ctx.shadowBlur = 28 * sc;
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 0;
                drawLinePass('fill', 0, 0, resolvedFill, true);
                ctx.restore();
              } else {
                ctx.save();
                if (metal) {
                  ctx.shadowBlur = 0;
                  ctx.shadowOffsetX = 0;
                  ctx.shadowOffsetY = 0;
                }
                drawLinePass('fill', 0, 0, resolvedFill, true);
                ctx.restore();
              }
            }
          }

          if (layer.style.underline || layer.style.strikethrough) {
            const tw = Math.min(w, ctx.measureText(line).width);
            const lx = align === 'left' ? 0 : align === 'right' ? w - tw : (w - tw) / 2;
            ctx.save();
            ctx.shadowBlur = 0;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
            ctx.strokeStyle = gradColors?.[0] ?? baseColor;
            ctx.lineWidth = Math.max(1.5, fs * 0.068);
            ctx.lineCap = 'round';
            if (layer.style.underline) {
              const uy = ly + fs * 1.06;
              ctx.beginPath();
              ctx.moveTo(lx, uy);
              ctx.lineTo(lx + tw, uy);
              ctx.stroke();
            }
            if (layer.style.strikethrough) {
              const sy = ly + fs * 0.52;
              ctx.beginPath();
              ctx.moveTo(lx, sy);
              ctx.lineTo(lx + tw, sy);
              ctx.stroke();
            }
            ctx.restore();
          }
        });
      }
    } else if (layer.kind === 'image') {
      const img =
        imageLayersMap?.[layer.id] ??
        getPlaceholderImage2d(
          layer.imageRimColor ?? layer.style.accentColor ?? '#ffae00',
          layer.style.bgColor ?? '#121010'
        );
      if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const mask = layer.style.clipMask || layer.imageMask || 'none';
        const isSoftFade = mask.startsWith('fade-') || mask === 'vignette';
        const borderStyle = layer.style.borderStyle ?? 'solid';
        const padPx = Math.max(0, Math.min(8, layer.style.imagePaddingCqw ?? 0)) * (width / 100);
        const tint = resolveImageTint(layer);

        const cutoutMode = layer.imageCutoutMode ?? 'auto-edge';
        const cutoutTol = layer.imageCutoutTolerance ?? 28;
        const cutoutSoft = layer.imageCutoutSoftness ?? 2;
        const cutoutColor = layer.imageCutoutColor;
        const isCutoutLayer = Boolean(layer.imageAutoCutout || layer.imageCutoutApplied);
        let srcImg: HTMLImageElement | HTMLCanvasElement = layer.imageAutoCutout
          ? ensureCutoutCanvas(
              img,
              buildCutoutCacheKey(img.currentSrc || img.src || layer.mediaId || layer.id, {
                mode: cutoutMode,
                tolerance: cutoutTol,
                softness: cutoutSoft,
                color: cutoutColor,
                maxDim: 1400,
              }),
              {
                mode: cutoutMode,
                tolerance: cutoutTol,
                softness: cutoutSoft,
                color: cutoutColor,
                maxDim: 1400,
              }
            )
          : img;

        const polishOpts = {
          sharpen: layer.imageSharpen ?? 0,
          denoise: layer.imageDenoise ?? 0,
          grain: layer.imageGrain ?? 0,
          grainSize: layer.imageGrainSize ?? 'fine',
          grainMono: layer.imageGrainMono !== false,
        };
        if (hasPixelPolish(polishOpts)) {
          const baseKey = `${img.currentSrc || img.src || layer.mediaId || layer.id}:${layer.imageAutoCutout ? 'cut' : 'raw'}`;
          srcImg = ensureEnhancedCanvas(
            srcImg,
            buildImagePolishCacheKey(baseKey, polishOpts, 1400),
            polishOpts,
            1400
          );
        }

        const srcW = srcImg instanceof HTMLImageElement ? srcImg.naturalWidth : srcImg.width;
        const srcH = srcImg instanceof HTMLImageElement ? srcImg.naturalHeight : srcImg.height;
        const alphaCacheKey = `${img.currentSrc || img.src || layer.mediaId || layer.id}:${layer.imageAutoCutout ? 'cut' : 'raw'}`;
        const isTransparentSubject =
          isCutoutLayer || hasCanvasOrImageTransparency(srcImg, alphaCacheKey);

        const traceMask = (targetCtx: CanvasRenderingContext2D, px: number, py: number, pw: number, ph: number) => {
          targetCtx.beginPath();
          if (mask === 'circle') {
            targetCtx.ellipse(px + pw / 2, py + ph / 2, pw / 2, ph / 2, 0, 0, Math.PI * 2);
          } else if (mask === 'squircle') {
            drawRoundedRect2d(targetCtx, px, py, pw, ph, Math.min(pw, ph) * 0.24);
          } else if (mask === 'pill') {
            drawRoundedRect2d(targetCtx, px, py, pw, ph, Math.min(pw, ph) / 2);
          } else if (mask === 'rounded') {
            drawRoundedRect2d(targetCtx, px, py, pw, ph, Math.min(pw, ph) * 0.12);
          } else if (mask === 'arch') {
            const archR = Math.min(pw / 2, ph * 0.55);
            const br = Math.min(pw, ph) * 0.08;
            targetCtx.moveTo(px, py + ph - br);
            targetCtx.lineTo(px, py + archR);
            targetCtx.arcTo(px, py, px + pw / 2, py, archR);
            targetCtx.arcTo(px + pw, py, px + pw, py + archR, archR);
            targetCtx.lineTo(px + pw, py + ph - br);
            targetCtx.arcTo(px + pw, py + ph, px + pw - br, py + ph, br);
            targetCtx.lineTo(px + br, py + ph);
            targetCtx.arcTo(px, py + ph, px, py + ph - br, br);
            targetCtx.closePath();
          } else if (mask === 'diamond') {
            targetCtx.moveTo(px + pw / 2, py);
            targetCtx.lineTo(px + pw, py + ph / 2);
            targetCtx.lineTo(px + pw / 2, py + ph);
            targetCtx.lineTo(px, py + ph / 2);
            targetCtx.closePath();
          } else if (mask === 'hexagon') {
            targetCtx.moveTo(px + pw * 0.25, py);
            targetCtx.lineTo(px + pw * 0.75, py);
            targetCtx.lineTo(px + pw, py + ph * 0.5);
            targetCtx.lineTo(px + pw * 0.75, py + ph);
            targetCtx.lineTo(px + pw * 0.25, py + ph);
            targetCtx.lineTo(px, py + ph * 0.5);
            targetCtx.closePath();
          } else if (radius > 0) {
            drawRoundedRect2d(targetCtx, px, py, pw, ph, radius);
          } else {
            targetCtx.rect(px, py, pw, ph);
          }
        };

        // Optional outer frame fill when padding > 0
        if (padPx > 0 && !isSoftFade) {
          ctx.save();
          traceMask(ctx, 0, 0, w, h);
          ctx.fillStyle = layer.style.bgColor ?? 'rgba(255,255,255,0.08)';
          ctx.fill();
          ctx.restore();
        }

        const ix = padPx;
        const iy = padPx;
        const iw = Math.max(4, w - padPx * 2);
        const ih = Math.max(4, h - padPx * 2);

        const layerAsset = getStudioAssetById(layer.mediaId);
        const combinedPhotoFilter = [layerAsset?.photoFilter, tint.filter].filter(Boolean).join(' ');

        const fit = layer.style.mediaFit ?? 'cover';
        const zoom = Math.max(1, Math.min(2.5, layer.imageScale ?? 1));
        let assetX = 50;
        let assetY = 50;
        if (layerAsset?.objectPosition) {
          const parts = layerAsset.objectPosition.trim().split(/\s+/);
          const px = parseFloat(parts[0] ?? '50');
          const py = parseFloat(parts[1] ?? '50');
          if (!Number.isNaN(px)) assetX = px;
          if (!Number.isNaN(py)) assetY = py;
        }
        const posX = Math.max(0, Math.min(100, layer.imagePosX ?? assetX)) / 100;
        const posY = Math.max(0, Math.min(100, layer.imagePosY ?? assetY)) / 100;
        const baseScale =
          fit === 'contain'
            ? Math.min(iw / Math.max(1, srcW), ih / Math.max(1, srcH))
            : Math.max(iw / Math.max(1, srcW), ih / Math.max(1, srcH));
        const finalScale = baseScale * zoom;
        const dw = srcW * finalScale;
        const dh = srcH * finalScale;
        const dx = ix + (iw - dw) * posX;
        const dy = iy + (ih - dh) * posY;

        const drawSubject = (targetCtx: CanvasRenderingContext2D, ox = 0, oy = 0) => {
          const hasTint = tint.tintOpacity > 0 && Boolean(tint.tintColor);
          const hasGrain = hasFilmGrain(polishOpts);
          const needsAlphaScratch = isTransparentSubject && (hasTint || hasGrain);

          if (needsAlphaScratch) {
            const sw = Math.max(1, Math.round(dw));
            const sh = Math.max(1, Math.round(dh));
            const scratch = document.createElement('canvas');
            scratch.width = sw;
            scratch.height = sh;
            const sCtx = scratch.getContext('2d');
            if (sCtx) {
              if (combinedPhotoFilter && 'filter' in sCtx) {
                sCtx.filter = combinedPhotoFilter;
              }
              sCtx.drawImage(srcImg, 0, 0, sw, sh);
              if (tint.hasDuotone && tint.duotoneIntensity > 0.005) {
                const duoKey = buildDuotoneCacheKey(
                  alphaCacheKey,
                  tint.duotoneShadow,
                  tint.duotoneHighlight,
                  1400
                );
                const duoCanvas = ensureDuotoneCanvas(
                  srcImg,
                  duoKey,
                  tint.duotoneShadow,
                  tint.duotoneHighlight,
                  1400
                );
                if (duoCanvas) {
                  sCtx.save();
                  sCtx.globalAlpha = Math.max(0, Math.min(1, tint.duotoneIntensity));
                  sCtx.drawImage(duoCanvas, 0, 0, sw, sh);
                  sCtx.restore();
                }
              }
              if ('filter' in sCtx) sCtx.filter = 'none';
              if (hasTint) {
                sCtx.save();
                sCtx.globalCompositeOperation = mapBlendToComposite(tint.blendMode);
                sCtx.globalAlpha = Math.max(0, Math.min(1, tint.tintOpacity));
                sCtx.fillStyle = tint.tintColor;
                sCtx.fillRect(0, 0, sw, sh);
                sCtx.restore();
              }
              if (hasGrain) {
                drawImageGrainOverlayOnCtx(sCtx, sw, sh, polishOpts, false);
              }
              // Guarantee zero tint/grain/filter bleed into transparent PNG pixels
              sCtx.save();
              sCtx.globalCompositeOperation = 'destination-in';
              sCtx.drawImage(srcImg, 0, 0, sw, sh);
              sCtx.restore();

              targetCtx.save();
              targetCtx.drawImage(scratch, dx - ox, dy - oy, dw, dh);
              targetCtx.restore();
            }
            scratch.width = 0;
            scratch.height = 0;
            return;
          }

          if (combinedPhotoFilter && 'filter' in targetCtx) {
            targetCtx.filter = combinedPhotoFilter;
          }
          targetCtx.drawImage(srcImg, dx - ox, dy - oy, dw, dh);
          if (tint.hasDuotone && tint.duotoneIntensity > 0.005) {
            const duoKey = buildDuotoneCacheKey(
              alphaCacheKey,
              tint.duotoneShadow,
              tint.duotoneHighlight,
              1400
            );
            const duoCanvas = ensureDuotoneCanvas(
              srcImg,
              duoKey,
              tint.duotoneShadow,
              tint.duotoneHighlight,
              1400
            );
            if (duoCanvas) {
              targetCtx.save();
              targetCtx.globalAlpha = Math.max(0, Math.min(1, tint.duotoneIntensity));
              targetCtx.drawImage(duoCanvas, dx - ox, dy - oy, dw, dh);
              targetCtx.restore();
            }
          }
          if ('filter' in targetCtx) targetCtx.filter = 'none';
          if (hasTint) {
            targetCtx.save();
            targetCtx.globalCompositeOperation = mapBlendToComposite(tint.blendMode);
            targetCtx.globalAlpha = Math.max(0, Math.min(1, tint.tintOpacity));
            targetCtx.fillStyle = tint.tintColor;
            targetCtx.fillRect(ix - ox, iy - oy, iw, ih);
            targetCtx.restore();
          }
          if (hasGrain) {
            targetCtx.save();
            targetCtx.translate(ix - ox, iy - oy);
            drawImageGrainOverlayOnCtx(targetCtx, iw, ih, polishOpts, false);
            targetCtx.restore();
          }
        };

        const rimSize = Math.max(0, Math.min(42, layer.imageRimSize ?? 0));
        const applyRim = () => {
          if (rimSize > 0) {
            ctx.shadowColor = hexToRgba2d(layer.imageRimColor ?? '#fbbf24', 0.85);
            ctx.shadowBlur = Math.max(6, rimSize * (width / 1080) * 1.45);
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
          }
        };

        if (isSoftFade) {
          const sw = Math.max(4, Math.round(iw));
          const sh = Math.max(4, Math.round(ih));
          const scratch = document.createElement('canvas');
          scratch.width = sw;
          scratch.height = sh;
          const sctx = scratch.getContext('2d');
          if (sctx) {
            sctx.save();
            if (radius > 0) {
              drawRoundedRect2d(sctx, 0, 0, sw, sh, radius);
              sctx.clip();
            }
            drawSubject(sctx, ix, iy);
            sctx.restore();

            sctx.save();
            sctx.globalCompositeOperation = 'destination-in';
            if (mask === 'fade-bottom') {
              const g = sctx.createLinearGradient(0, 0, 0, sh);
              for (const stop of computeBottomFadeStops(layer.imageFadeStart, layer.imageFadeSoftness)) {
                g.addColorStop(stop.offset, `rgba(0,0,0,${stop.alpha})`);
              }
              sctx.fillStyle = g;
              sctx.fillRect(0, 0, sw, sh);
            } else if (mask === 'fade-vertical') {
              const g = sctx.createLinearGradient(0, 0, 0, sh);
              g.addColorStop(0, 'rgba(0,0,0,0)');
              g.addColorStop(0.18, 'rgba(0,0,0,1)');
              g.addColorStop(0.72, 'rgba(0,0,0,1)');
              g.addColorStop(1, 'rgba(0,0,0,0)');
              sctx.fillStyle = g;
              sctx.fillRect(0, 0, sw, sh);
            } else {
              const innerStop = mask === 'vignette' ? 0.52 : 0.34;
              const outerStop = mask === 'vignette' ? 0.96 : 0.88;
              sctx.translate(sw / 2, sh / 2);
              sctx.scale(1, sh / Math.max(1, sw));
              const rg = sctx.createRadialGradient(0, 0, sw * 0.5 * innerStop, 0, 0, sw * 0.5 * outerStop);
              rg.addColorStop(0, 'rgba(0,0,0,1)');
              rg.addColorStop(0.6, 'rgba(0,0,0,0.72)');
              rg.addColorStop(1, 'rgba(0,0,0,0)');
              sctx.fillStyle = rg;
              sctx.fillRect(-sw, -sh, sw * 2, sh * 2);
            }
            sctx.restore();

            ctx.save();
            applyRim();
            ctx.drawImage(scratch, ix, iy, iw, ih);
            ctx.restore();
          }
          scratch.width = 0;
          scratch.height = 0;
        } else {
          ctx.save();
          if (rimSize > 0 && isCutoutLayer) {
            applyRim();
            traceMask(ctx, ix, iy, iw, ih);
            ctx.clip();
            drawSubject(ctx);
          } else {
            traceMask(ctx, ix, iy, iw, ih);
            ctx.clip();
            drawSubject(ctx);
          }
          ctx.restore();
        }

        if ((layer.style.borderWidth ?? 0) > 0 && mask !== 'diamond' && !isSoftFade) {
          const bw = borderStyle === 'double' ? Math.max(3, layer.style.borderWidth ?? 2) : layer.style.borderWidth ?? 2;
          ctx.save();
          ctx.strokeStyle = layer.style.borderColor ?? '#ffffff';
          if (borderStyle === 'dashed') {
            ctx.setLineDash([bw * 3, bw * 2]);
            ctx.lineWidth = bw;
            traceMask(ctx, 0, 0, w, h);
            ctx.stroke();
          } else if (borderStyle === 'double') {
            const inner = Math.max(1.5, bw * 0.3);
            ctx.lineWidth = inner;
            traceMask(ctx, inner / 2, inner / 2, w - inner, h - inner);
            ctx.stroke();
            const inset = bw * 0.72;
            traceMask(ctx, inset, inset, Math.max(4, w - inset * 2), Math.max(4, h - inset * 2));
            ctx.stroke();
          } else {
            ctx.lineWidth = bw;
            traceMask(ctx, 0, 0, w, h);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
    } else if (layer.kind === 'logo' && logoImg && logoImg.complete) {
      const ratio = logoImg.naturalWidth / Math.max(1, logoImg.naturalHeight);
      let dw = w;
      let dh = dw / ratio;
      if (dh > h) {
        dh = h;
        dw = dh * ratio;
      }
      ctx.drawImage(logoImg, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else if (layer.kind === 'pix-qr') {
      drawRoundedRect2d(ctx, 0, 0, w, h, radius || 20 * exportScale);
      ctx.fillStyle = layer.style.bgColor ?? '#ffffff';
      ctx.fill();
      const useGlobal = layer.pixUseGlobal !== false;
      const key = useGlobal ? pixConfig?.pixKey ?? '' : layer.pixKeyOverride ?? '';
      const payload = key.trim()
        ? buildPixBrCode({
            headline: '',
            subtitle: '',
            pixKey: key,
            merchantName: useGlobal
              ? pixConfig?.merchantName ?? 'IGREJA'
              : layer.pixMerchantOverride || pixConfig?.merchantName || 'IGREJA',
            merchantCity: useGlobal
              ? pixConfig?.merchantCity ?? 'BRASIL'
              : layer.pixCityOverride || pixConfig?.merchantCity || 'BRASIL',
            bankInfo: '',
            verseText: '',
          })
        : '';
      const qrImg = loadCachedQr(payload, makeQrDataUrl);
      const qrSize = Math.min(w, h) * 0.72;
      const qrTop = h * 0.08;
      if (qrImg) {
        ctx.drawImage(qrImg, (w - qrSize) / 2, qrTop, qrSize, qrSize);
      }
      ctx.fillStyle = layer.style.color ?? '#064e3b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const padX = 12 * exportScale;
      const keyFs = Math.max(14 * exportScale, width * 0.028);
      const capFs = Math.max(12 * exportScale, width * 0.024);
      let textY = qrTop + qrSize + 10 * exportScale;
      if (layer.pixShowKeyText && key) {
        ctx.font = `700 ${keyFs}px "JetBrains Mono", monospace`;
        ctx.fillText(key, w / 2, textY, Math.max(10, w - padX * 2));
        textY += keyFs * 1.24;
      }
      if (layer.pixCaption) {
        ctx.font = `600 ${capFs}px ${fontFamily}`;
        ctx.fillText(layer.pixCaption, w / 2, textY, Math.max(10, w - padX * 2));
      }
    } else if (layer.kind === 'instagram-qr') {
      drawRoundedRect2d(ctx, 0, 0, w, h, radius || 20 * exportScale);
      ctx.fillStyle = layer.style.bgColor ?? '#ffffff';
      ctx.fill();
      const useGlobal = layer.igUseGlobal !== false;
      const rawHandle = useGlobal ? instagramConfig?.handle ?? '' : layer.igHandleOverride ?? '';
      const url = buildInstagramUrl(rawHandle);
      const display = formatInstagramDisplay(rawHandle);
      const qrImg = loadCachedQr(url, makeQrDataUrl);
      const qrSize = Math.min(w, h) * 0.72;
      const qrTop = h * 0.08;
      if (qrImg) {
        ctx.drawImage(qrImg, (w - qrSize) / 2, qrTop, qrSize, qrSize);
      }
      ctx.fillStyle = layer.style.color ?? '#831843';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const padX = 12 * exportScale;
      const handleFs = Math.max(16 * exportScale, width * 0.036);
      const capFs = Math.max(12 * exportScale, width * 0.024);
      let textY = qrTop + qrSize + 10 * exportScale;
      if (display) {
        ctx.font = `800 ${handleFs}px ${fontFamily}`;
        ctx.fillText(display, w / 2, textY, Math.max(10, w - padX * 2));
        textY += handleFs * 1.2;
      }
      if (layer.igCaption) {
        ctx.font = `600 ${capFs}px ${fontFamily}`;
        ctx.fillText(layer.igCaption, w / 2, textY, Math.max(10, w - padX * 2));
      }
    } else if (layer.kind === 'countdown') {
      let remaining = 0;
      if (layer.countdownMode === 'target-time' && layer.countdownTargetTime) {
        const [hs, ms] = layer.countdownTargetTime.split(':');
        const target = new Date(nowMs);
        target.setHours(Number(hs) || 0, Number(ms) || 0, 0, 0);
        if (target.getTime() < nowMs - 60_000) target.setDate(target.getDate() + 1);
        remaining = Math.max(0, Math.ceil((target.getTime() - nowMs) / 1000));
      } else {
        remaining = Math.max(0, Math.floor((layer.countdownDurationSec ?? 300) - elapsedSec));
      }
      const p = (n: number) => String(n).padStart(2, '0');
      const hrs = Math.floor(remaining / 3600);
      const mins = Math.floor((remaining % 3600) / 60);
      const secs = remaining % 60;
      const text =
        remaining === 0 && layer.countdownFinishText
          ? layer.countdownFinishText
          : hrs > 0
            ? `${p(hrs)}:${p(mins)}:${p(secs)}`
            : `${p(mins)}:${p(secs)}`;
      const hasFinishMsg = remaining === 0 && Boolean(layer.countdownFinishText);
      const fs = ((layer.style.fontSizeCqw ?? 13) / 100) * width * (hasFinishMsg ? 0.44 : 1);
      const effectiveColor =
        layer.countdownUrgentPulse && remaining > 0 && remaining <= 60
          ? layer.countdownUrgentColor ?? '#f87171'
          : layer.style.color ?? '#ffffff';

      if (layer.countdownStyle === 'newyear-clock') {
        const dialBg = layer.style.bgColor ?? '#fbf6eb';
        const goldColor = layer.style.accentColor ?? layer.style.color ?? '#d4a03a';
        const goldLight = shadeHex(goldColor, 0.72);
        const goldDark = shadeHex(goldColor, -0.48);
        const isLightDial = isLightHexColor(dialBg);
        const dialSize = Math.min(w, h);
        const dialX = (w - dialSize) / 2;
        const dialY = (h - dialSize) / 2;
        const cx = dialX + dialSize / 2;
        const cy = dialY + dialSize / 2;
        const angles = computeNewYearClockAngles(remaining);
        const finished = remaining === 0;
        const dialPhoto = loadCachedThemeBackdrop(getNewYearClockDialUrl(dialBg));

        ctx.save();
        if (finished) {
          ctx.globalAlpha *= 0.28;
        }
        ctx.save();
        ctx.translate(dialX, dialY);
        if (dialPhoto) {
          ctx.save();
          ctx.shadowColor = isLightDial ? 'rgba(58,36,8,0.28)' : 'rgba(0,0,0,0.68)';
          ctx.shadowBlur = dialSize * 0.045;
          ctx.shadowOffsetY = dialSize * 0.022;
          ctx.drawImage(dialPhoto, 0, 0, dialSize, dialSize);
          ctx.restore();
        } else {
          drawOrnateGoldClockDial2d(ctx, dialSize, dialBg, goldColor);
        }
        drawOrnateGoldClockHands2d(
          ctx,
          dialSize / 2,
          dialSize / 2,
          dialSize * 0.47,
          angles,
          goldColor,
          true
        );
        ctx.restore();
        ctx.restore();

        if (layer.countdownShowDigital !== false && !finished) {
          const digitalText = hrs > 0 ? `${p(hrs)}:${p(mins)}:${p(secs)}` : `${p(mins)}:${p(secs)}`;
          const dFs = Math.max(12 * exportScale, ((layer.style.fontSizeCqw ?? 4.6) * 0.78 / 100) * width);
          const pillW = Math.max(dialSize * 0.30, dFs * digitalText.length * 0.68 + dFs * 1.4);
          const pillH = dFs * 1.44;
          const pillX = cx - pillW / 2;
          const pillY = dialY + dialSize * 0.675 - pillH / 2;

          ctx.save();
          ctx.shadowColor = isLightDial ? 'rgba(56,36,8,0.18)' : 'rgba(0,0,0,0.58)';
          ctx.shadowBlur = 12 * exportScale;
          ctx.shadowOffsetY = 3 * exportScale;
          drawRoundedRect2d(ctx, pillX, pillY, pillW, pillH, Math.max(4, 6 * exportScale));
          ctx.fillStyle = isLightDial ? 'rgba(250,244,230,0.92)' : 'rgba(18,15,11,0.94)';
          ctx.fill();
          ctx.strokeStyle = rgbaFromHex(goldColor, isLightDial ? 0.56 : 0.62);
          ctx.lineWidth = Math.max(1, exportScale);
          ctx.stroke();

          ctx.shadowColor = 'transparent';
          ctx.font = `600 ${dFs}px ${resolveStudioFontCss(layer.style.fontFamily ?? 'classic')}`;
          ctx.fillStyle =
            layer.countdownUrgentPulse && remaining > 0 && remaining <= 60
              ? layer.countdownUrgentColor ?? '#f87171'
              : isLightDial
                ? shadeHex(goldColor, -0.5)
                : goldLight;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(digitalText, cx, pillY + pillH / 2 + dFs * 0.04, pillW * 0.88);
          ctx.restore();
        }

        if (finished) {
          const flashGrad = ctx.createRadialGradient(cx, cy, dialSize * 0.02, cx, cy, dialSize * 0.65);
          flashGrad.addColorStop(0, 'rgba(255,253,240,0.88)');
          flashGrad.addColorStop(0.28, 'rgba(255,232,162,0.45)');
          flashGrad.addColorStop(1, 'rgba(245,192,72,0)');
          ctx.save();
          ctx.fillStyle = flashGrad;
          ctx.beginPath();
          ctx.arc(cx, cy, dialSize * 0.65, 0, Math.PI * 2);
          ctx.fill();

          const finishHeadline = (layer.countdownFinishText?.trim() || 'FELIZ ANO NOVO!').toUpperCase();
          const fFs = Math.max(20 * exportScale, ((layer.style.fontSizeCqw ?? 5.2) * 1.45 / 100) * width);
          const fGrad = ctx.createLinearGradient(0, cy - fFs * 0.55, 0, cy + fFs * 0.55);
          fGrad.addColorStop(0, '#fff6cf');
          fGrad.addColorStop(0.45, goldColor);
          fGrad.addColorStop(0.78, goldDark);
          fGrad.addColorStop(1, goldLight);
          ctx.font = `700 ${fFs}px ${resolveStudioFontCss(layer.style.fontFamily ?? 'classic')}`;
          ctx.fillStyle = fGrad;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = 'rgba(82,48,6,0.38)';
          ctx.shadowBlur = 10 * exportScale;
          ctx.shadowOffsetY = 3 * exportScale;
          ctx.fillText(finishHeadline, cx, cy, w * 0.9);
          ctx.restore();
        }
      } else if (layer.countdownStyle === 'split-flap' && remaining > 0) {
        const groups = text.split(':');
        const cardW = fs * 1.48;
        const cardH = fs * 1.32;
        const gap = fs * 0.22;
        const colonW = fs * 0.24;
        const totalW = groups.length * cardW + (groups.length - 1) * (colonW + gap * 2);
        let curX = (w - totalW) / 2;
        const topY = (h - cardH) / 2;
        const cardBg = layer.style.bgColor ?? '#181a1f';
        groups.forEach((group, gIdx) => {
          if (gIdx > 0) {
            const dotX = curX + colonW / 2;
            ctx.save();
            ctx.fillStyle = effectiveColor;
            ctx.shadowColor = 'rgba(0,0,0,0.6)';
            ctx.shadowBlur = 6 * exportScale;
            const dotR = Math.max(2 * exportScale, fs * 0.055);
            ctx.beginPath();
            ctx.arc(dotX, h / 2 - fs * 0.16, dotR, 0, Math.PI * 2);
            ctx.arc(dotX, h / 2 + fs * 0.16, dotR, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            curX += colonW + gap;
          }
          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.6)';
          ctx.shadowBlur = 22 * exportScale;
          ctx.shadowOffsetY = 10 * exportScale;
          drawRoundedRect2d(ctx, curX, topY, cardW, cardH, Math.max(6 * exportScale, fs * 0.1));
          const cardGrad = ctx.createLinearGradient(0, topY, 0, topY + cardH);
          cardGrad.addColorStop(0, shadeHex(cardBg, 0.15));
          cardGrad.addColorStop(0.49, cardBg);
          cardGrad.addColorStop(0.5, shadeHex(cardBg, -0.28));
          cardGrad.addColorStop(0.52, shadeHex(cardBg, -0.14));
          cardGrad.addColorStop(1, shadeHex(cardBg, -0.28));
          ctx.fillStyle = cardGrad;
          ctx.fill();
          ctx.restore();

          ctx.save();
          ctx.strokeStyle = 'rgba(255,255,255,0.14)';
          ctx.lineWidth = Math.max(1, exportScale);
          drawRoundedRect2d(ctx, curX, topY, cardW, cardH, Math.max(6 * exportScale, fs * 0.1));
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.font = `${layer.style.fontWeight ?? 700} ${fs}px ${resolveStudioFontCss(layer.style.fontFamily ?? 'mono')}`;
          ctx.fillStyle = effectiveColor;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = 'rgba(0,0,0,0.55)';
          ctx.shadowBlur = 6 * exportScale;
          ctx.fillText(group, curX + cardW / 2, h / 2 + fs * 0.03, cardW * 0.9);
          ctx.restore();

          // Mechanical center hinge seam
          ctx.save();
          ctx.fillStyle = 'rgba(0,0,0,0.72)';
          ctx.fillRect(curX, h / 2 - exportScale, cardW, Math.max(1.5, 2 * exportScale));
          ctx.fillStyle = 'rgba(255,255,255,0.14)';
          ctx.fillRect(curX, h / 2 + exportScale, cardW, Math.max(1, exportScale));
          ctx.restore();

          curX += cardW + gap;
        });
      } else if (layer.countdownStyle === 'sculpted') {
        ctx.save();
        ctx.font = `${layer.style.fontWeight ?? 800} ${fs}px ${resolveStudioFontCss(layer.style.fontFamily ?? 'anton')}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = shadeHex(effectiveColor, -0.58);
        ctx.fillText(text, w / 2, h / 2 + 4 * exportScale, w);
        ctx.fillStyle = effectiveColor;
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 24 * exportScale;
        ctx.shadowOffsetY = 12 * exportScale;
        ctx.fillText(text, w / 2, h / 2, w);
        ctx.restore();
      } else {
        ctx.font = `${layer.style.fontWeight ?? 700} ${fs}px ${resolveStudioFontCss(layer.style.fontFamily ?? 'mono')}`;
        ctx.fillStyle = effectiveColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = layer.style.textGlowColor ?? 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = Math.max(12, (layer.style.textGlowSize ?? 20) * exportScale);
        ctx.fillText(text, w / 2, h / 2, w);
      }
    } else if (layer.kind === 'agenda') {
      drawRoundedRect2d(ctx, 0, 0, w, h, radius || 18 * exportScale);
      ctx.save();
      ctx.globalAlpha *= layer.style.bgOpacity ?? 0.5;
      ctx.fillStyle = layer.style.bgColor ?? '#0f172a';
      ctx.fill();
      ctx.restore();
      const items = layer.agendaItems ?? [];
      const pad = 26 * exportScale;
      const titleFs = Math.max(14 * exportScale, width * 0.025);
      const timeFs = Math.max(14 * exportScale, width * 0.027);
      const labelFs = Math.max(16 * exportScale, width * 0.032);
      const detailFs = Math.max(12 * exportScale, width * 0.023);
      const titleStep = layer.agendaTitle ? titleFs * 1.45 : 0;
      const rowH = Math.min(78 * exportScale, (h - pad * 2 - titleStep) / Math.max(1, items.length));
      let curY = pad;
      if (layer.agendaTitle) {
        ctx.font = `700 ${titleFs}px ${fontFamily}`;
        ctx.fillStyle = layer.style.accentColor ?? '#93c5fd';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(layer.agendaTitle.toUpperCase(), pad, curY, Math.max(10, w - pad * 2));
        curY += titleStep;
      }
      items.forEach((row) => {
        ctx.font = `700 ${timeFs}px "JetBrains Mono", monospace`;
        ctx.fillStyle = layer.style.accentColor ?? '#93c5fd';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(row.time, pad, curY, w * 0.23);
        ctx.font = `700 ${labelFs}px ${fontFamily}`;
        ctx.fillStyle = layer.style.color ?? '#ffffff';
        ctx.fillText(row.label, pad + w * 0.25, curY - 2 * exportScale, Math.max(10, w * 0.72 - pad));
        if (row.detail) {
          ctx.font = `500 ${detailFs}px ${fontFamily}`;
          ctx.fillStyle = layer.style.color ?? '#ffffff';
          ctx.globalAlpha *= 0.75;
          ctx.fillText(row.detail, pad + w * 0.25, curY + labelFs * 1.08, Math.max(10, w * 0.72 - pad));
          ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        }
        curY += rowH;
      });
    } else if (layer.kind === 'ticker') {
      const baseHex = layer.style.bgColor ?? '#9f1239';
      const op = layer.style.bgOpacity ?? 0.96;
      const castSh = layer.tickerCastShadow ?? 0.65;
      const mat = layer.tickerMaterial ?? 'satin';
      ctx.save();
      if (castSh > 0.01) {
        ctx.shadowColor = `rgba(0,0,0,${(castSh * 0.6).toFixed(2)})`;
        ctx.shadowBlur = 28 * castSh * exportScale;
        ctx.shadowOffsetY = 12 * castSh * exportScale;
      }
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      if (mat === 'brushed-metal') {
        grad.addColorStop(0, rgbaFromHex(shadeHex(baseHex, 0.3), op));
        grad.addColorStop(0.32, rgbaFromHex(shadeHex(baseHex, -0.04), op));
        grad.addColorStop(0.68, rgbaFromHex(shadeHex(baseHex, -0.34), op));
        grad.addColorStop(1, rgbaFromHex(shadeHex(baseHex, 0.25), op));
      } else if (mat === 'broadcast-glass') {
        grad.addColorStop(0, rgbaFromHex(baseHex, Math.min(0.92, op * 0.78)));
        grad.addColorStop(1, rgbaFromHex('#05070d', Math.min(0.94, op * 0.88)));
      } else {
        grad.addColorStop(0, rgbaFromHex(shadeHex(baseHex, mat === 'satin' ? 0.2 : 0.1), op));
        grad.addColorStop(0.55, rgbaFromHex(baseHex, op));
        grad.addColorStop(1, rgbaFromHex(shadeHex(baseHex, -0.32), op));
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      // Top bevel highlight and bottom shadow line
      ctx.fillStyle = mat === 'brushed-metal' ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.28)';
      ctx.fillRect(0, 0, w, Math.max(1.5, 2 * exportScale));
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(0, h - Math.max(2, 3 * exportScale), w, Math.max(2, 3 * exportScale));

      const fs = ((layer.style.fontSizeCqw ?? 3) / 100) * width;
      const leadText = layer.tickerLeadLabel?.trim() ?? '';
      let leadW = 0;
      if (leadText) {
        ctx.font = `800 ${fs}px ${fontFamily}`;
        leadW = Math.min(w * 0.32, ctx.measureText(leadText.toUpperCase()).width + fs * 1.9);
      }

      const sep = (layer.tickerSeparator ?? '•').trim() || '•';
      const baseText = (layer.text ?? 'AVISO').trim() || 'AVISO';
      const labelText = layer.style.uppercase !== false ? baseText.toUpperCase() : baseText;
      const unit = `${labelText}    ${sep}    `;
      ctx.save();
      ctx.beginPath();
      ctx.rect(leadW, 0, Math.max(10, w - leadW), h);
      ctx.clip();
      ctx.font = `${layer.style.fontWeight ?? 700} ${fs}px ${fontFamily}`;
      ctx.fillStyle = layer.style.color ?? '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.46)';
      ctx.shadowBlur = 4 * exportScale;
      const unitW = Math.max(80, ctx.measureText(unit).width);
      const railW = Math.max(10, w - leadW);
      const speedSec = Math.max(6, layer.tickerSpeedSec ?? 22);
      const speedPx = layer.tickerPaused ? 0 : (unitW * 4) / speedSec;
      const rawOffset = (elapsedSec * speedPx) % unitW;
      const startX =
        layer.tickerDirection === 'right'
          ? leadW - unitW + rawOffset
          : leadW - rawOffset;
      for (let x = startX; x < leadW + railW + unitW; x += unitW) {
        ctx.fillText(unit, x, h / 2);
      }
      ctx.restore();

      if (leadText && leadW > 0) {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.45)';
        ctx.shadowBlur = 16 * exportScale;
        ctx.shadowOffsetX = 6 * exportScale;
        ctx.fillStyle = layer.tickerLeadBgColor ?? '#f8f5ee';
        ctx.fillRect(0, 0, leadW, h);
        ctx.restore();
        ctx.font = `800 ${fs}px ${fontFamily}`;
        ctx.fillStyle = layer.tickerLeadTextColor ?? '#7f1d1d';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(leadText.toUpperCase(), leadW / 2, h / 2, leadW - 8 * exportScale);
      }
    } else if (layer.kind === 'effect') {
      const variant = layer.style.fxVariant ?? 'flare-gold';
      const meta = STUDIO_FX_VARIANT_META[variant];
      const fxCol = layer.style.fxColor ?? layer.style.color ?? meta.defaultColor;
      const inten = Math.max(0.2, Math.min(1.5, layer.style.fxIntensity ?? 1));
      ctx.globalAlpha *= Math.min(1, inten);

      if (variant === 'silk-gold-corners') {
        drawGoldSilkCorners2d(ctx, w, h, fxCol);
      } else if (meta.category === 'smoke') {
        const isBlackSmoke = variant === 'smoke-black';
        const isWisps = variant === 'smoke-wisps';
        const sA = getOrganicSmokeCanvas(fxCol, 101);
        const sB = getOrganicSmokeCanvas(fxCol, 211);
        if (sA && sB) {
          ctx.save();
          ctx.globalAlpha *= isWisps ? 0.64 : isBlackSmoke ? 0.9 : 0.88;
          ctx.drawImage(sA, -w * 0.14, h * 0.04, w * 1.12, h * 1.04);
          ctx.restore();
          ctx.save();
          ctx.globalAlpha *= isWisps ? 0.58 : isBlackSmoke ? 0.84 : 0.82;
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(sB, -w * 0.12, h * 0.08, w * 1.08, h * 1.0);
          ctx.restore();
        } else {
          const g1 = ctx.createRadialGradient(w * 0.34, h * 0.72, 2, w * 0.34, h * 0.72, Math.max(w, h) * 0.48);
          g1.addColorStop(0, hexToRgba2d(fxCol, isBlackSmoke ? 0.72 : 0.56));
          g1.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g1;
          ctx.fillRect(0, 0, w, h);
        }
      } else if (meta.category === 'shadow') {
        if (variant === 'radial-shadow') {
          const r = Math.max(w, h) * 0.68;
          const vg = ctx.createRadialGradient(w * 0.5, h * 0.48, Math.min(w, h) * 0.18, w * 0.5, h * 0.48, r);
          vg.addColorStop(0, 'rgba(0,0,0,0)');
          vg.addColorStop(0.55, hexToRgba2d(fxCol, 0.44));
          vg.addColorStop(0.88, hexToRgba2d(fxCol, 0.9));
          vg.addColorStop(1, fxCol);
          ctx.fillStyle = vg;
          ctx.fillRect(0, 0, w, h);
        } else {
          const vg =
            variant === 'top-vignette'
              ? ctx.createLinearGradient(0, h, 0, 0)
              : variant === 'side-shadow-left'
                ? ctx.createLinearGradient(w, 0, 0, 0)
                : variant === 'side-shadow-right'
                  ? ctx.createLinearGradient(0, 0, w, 0)
                  : ctx.createLinearGradient(0, 0, 0, h);
          vg.addColorStop(0, 'rgba(0,0,0,0)');
          vg.addColorStop(0.28, hexToRgba2d(fxCol, 0.28));
          vg.addColorStop(0.62, hexToRgba2d(fxCol, 0.74));
          vg.addColorStop(0.86, hexToRgba2d(fxCol, 0.96));
          vg.addColorStop(1, fxCol);
          ctx.fillStyle = vg;
          ctx.fillRect(0, 0, w, h);
        }
      } else if (variant === 'embers-front' || variant === 'stars-front') {
        const isStars = variant === 'stars-front';
        const scalePx = width / 1080;
        for (const p of CINEMA_MICRO_DOTS) {
          ctx.save();
          ctx.globalAlpha *= p.alpha * 0.72;
          ctx.fillStyle = isStars ? '#e0f7ff' : '#ffd599';
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, Math.max(0.8, p.size * 0.55 * scalePx), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        for (const s of CINEMA_SPARKS) {
          ctx.save();
          ctx.translate(s.x * w, s.y * h);
          ctx.rotate((s.rot * Math.PI) / 180);
          ctx.globalAlpha *= s.alpha;
          ctx.shadowColor = fxCol;
          ctx.shadowBlur = s.blur * 3.5 * scalePx;
          ctx.fillStyle = isStars ? '#ffffff' : '#fff8d6';
          ctx.beginPath();
          ctx.ellipse(0, 0, Math.max(1.4, s.w * 0.65 * scalePx), Math.max(0.9, s.h * 0.65 * scalePx), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (!isStars) {
          for (const f of CINEMA_EDGE_FLARES) {
            const fr = Math.max(w, h) * (f.rPct / 100) * 0.5;
            const fg = ctx.createRadialGradient(f.x * w, f.y * h, 2, f.x * w, f.y * h, fr);
            fg.addColorStop(0, `rgba(255,226,170,${f.alpha})`);
            fg.addColorStop(0.35, hexToRgba2d(fxCol, f.alpha * 0.7));
            fg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = fg;
            ctx.fillRect(0, 0, w, h);
          }
        }
      } else if (variant === 'bokeh-gold' || variant === 'bokeh-cyan' || variant === 'bokeh-rose') {
        const coreRgb =
          variant === 'bokeh-cyan'
            ? '224,247,255'
            : variant === 'bokeh-rose'
              ? '255,228,240'
              : '255,248,220';
        const scalePx = width / 1080;
        const orbs = [
          { x: 0.10, y: 0.14, r: 22, a: 0.22 },
          { x: 0.88, y: 0.12, r: 28, a: 0.20 },
          { x: 0.06, y: 0.44, r: 15, a: 0.30 },
          { x: 0.93, y: 0.42, r: 19, a: 0.26 },
          { x: 0.14, y: 0.74, r: 30, a: 0.24 },
          { x: 0.86, y: 0.78, r: 24, a: 0.22 },
          { x: 0.22, y: 0.26, r: 9, a: 0.44 },
          { x: 0.79, y: 0.24, r: 8, a: 0.42 },
          { x: 0.08, y: 0.88, r: 12, a: 0.36 },
          { x: 0.91, y: 0.89, r: 13, a: 0.34 },
        ];
        for (const orb of orbs) {
          const or = orb.r * scalePx;
          const og = ctx.createRadialGradient(orb.x * w, orb.y * h, 0, orb.x * w, orb.y * h, or);
          og.addColorStop(0, `rgba(${coreRgb},${Math.min(1, orb.a * 1.4)})`);
          og.addColorStop(0.5, hexToRgba2d(fxCol, orb.a));
          og.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = og;
          ctx.beginPath();
          ctx.arc(orb.x * w, orb.y * h, or, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (variant === 'radial-glow') {
        const r = Math.min(w, h) * 0.58;
        const rg = ctx.createRadialGradient(w * 0.5, h * 0.48, 2, w * 0.5, h * 0.48, r);
        rg.addColorStop(0, 'rgba(255,238,200,0.44)');
        rg.addColorStop(0.28, hexToRgba2d(fxCol, 0.82));
        rg.addColorStop(0.60, hexToRgba2d(fxCol, 0.34));
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, w, h);
      } else if (variant === 'corner-flare') {
        const r = Math.min(w, h) * 0.54;
        const rg = ctx.createRadialGradient(w * 0.5, h * 0.5, 2, w * 0.5, h * 0.5, r);
        rg.addColorStop(0, 'rgba(255,244,216,0.70)');
        rg.addColorStop(0.26, hexToRgba2d(fxCol, 0.82));
        rg.addColorStop(0.56, hexToRgba2d(fxCol, 0.28));
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, w, h);
      } else if (variant === 'flare-uplight') {
        const rg = ctx.createRadialGradient(w * 0.5, h, 2, w * 0.5, h, Math.max(w * 0.65, h * 0.85));
        rg.addColorStop(0, 'rgba(255,248,225,0.72)');
        rg.addColorStop(0.35, hexToRgba2d(fxCol, 0.68));
        rg.addColorStop(0.7, hexToRgba2d(fxCol, 0.22));
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, w, h);
      } else if (variant === 'flare-pillar') {
        const pg = ctx.createLinearGradient(0, 0, w, 0);
        pg.addColorStop(0, 'rgba(0,0,0,0)');
        pg.addColorStop(0.24, hexToRgba2d(fxCol, 0.18));
        pg.addColorStop(0.44, hexToRgba2d(fxCol, 0.62));
        pg.addColorStop(0.5, 'rgba(255,255,255,0.88)');
        pg.addColorStop(0.56, hexToRgba2d(fxCol, 0.62));
        pg.addColorStop(0.76, hexToRgba2d(fxCol, 0.18));
        pg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pg;
        ctx.fillRect(0, 0, w, h);
      } else if (variant === 'flare-sunburst') {
        const ox = w * 0.5;
        const oy = h * 0.08;
        const maxR = Math.hypot(w, h) * 0.95;
        for (let i = -5; i <= 5; i++) {
          const a0 = Math.PI * 0.5 + i * 0.22 - 0.04;
          const a1 = a0 + 0.09;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(ox + Math.cos(a0) * maxR, oy + Math.sin(a0) * maxR);
          ctx.lineTo(ox + Math.cos(a1) * maxR, oy + Math.sin(a1) * maxR);
          ctx.closePath();
          const rg = ctx.createRadialGradient(ox, oy, 2, ox, oy, maxR * 0.72);
          rg.addColorStop(0, hexToRgba2d(fxCol, 0.44));
          rg.addColorStop(0.55, hexToRgba2d(fxCol, 0.16));
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = rg;
          ctx.fill();
        }
        const core = ctx.createRadialGradient(ox, oy, 2, ox, oy, Math.min(w, h) * 0.36);
        core.addColorStop(0, 'rgba(255,255,255,0.92)');
        core.addColorStop(0.36, hexToRgba2d(fxCol, 0.6));
        core.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = core;
        ctx.fillRect(0, 0, w, h);
      } else if (variant === 'flare-duo-stage') {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w * 0.24, 0);
        ctx.lineTo(w * 0.88, h);
        ctx.lineTo(w * 0.34, h);
        ctx.closePath();
        const gL = ctx.createLinearGradient(0, 0, w * 0.6, h);
        gL.addColorStop(0, 'rgba(255,255,255,0.68)');
        gL.addColorStop(0.3, hexToRgba2d(fxCol, 0.52));
        gL.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gL;
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(w * 0.76, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(w * 0.66, h);
        ctx.lineTo(w * 0.12, h);
        ctx.closePath();
        const gR = ctx.createLinearGradient(w, 0, w * 0.4, h);
        gR.addColorStop(0, 'rgba(255,244,214,0.68)');
        gR.addColorStop(0.3, hexToRgba2d('#f59e0b', 0.48));
        gR.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gR;
        ctx.fill();
      } else if (variant === 'flare-prism') {
        const g1 = ctx.createRadialGradient(w * 0.16, h * 0.22, 4, w * 0.16, h * 0.22, Math.max(w, h) * 0.58);
        g1.addColorStop(0, hexToRgba2d(fxCol, 0.66));
        g1.addColorStop(0.45, hexToRgba2d('#f97316', 0.32));
        g1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, w, h);
        const g2 = ctx.createRadialGradient(w * 0.84, h * 0.78, 4, w * 0.84, h * 0.78, Math.max(w, h) * 0.58);
        g2.addColorStop(0, hexToRgba2d('#38bdf8', 0.62));
        g2.addColorStop(0.48, hexToRgba2d('#8b5cf6', 0.3));
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, w, h);
      } else if (variant === 'flare-ring-halo') {
        const r = Math.min(w, h) * 0.42;
        ctx.save();
        ctx.strokeStyle = hexToRgba2d(fxCol, 0.62);
        ctx.lineWidth = Math.max(2, r * 0.05);
        ctx.shadowColor = fxCol;
        ctx.shadowBlur = r * 0.22;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = Math.max(1.2, r * 0.025);
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, r * 0.69, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        const core = ctx.createRadialGradient(w * 0.5, h * 0.5, 1, w * 0.5, h * 0.5, r * 0.48);
        core.addColorStop(0, 'rgba(255,255,255,0.92)');
        core.addColorStop(0.36, hexToRgba2d(fxCol, 0.68));
        core.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = core;
        ctx.fillRect(0, 0, w, h);
      } else if (variant === 'flare-starburst') {
        const rad = ctx.createRadialGradient(w * 0.5, h * 0.5, 1, w * 0.5, h * 0.5, Math.min(w, h) * 0.5);
        rad.addColorStop(0, 'rgba(255,255,255,0.98)');
        rad.addColorStop(0.2, hexToRgba2d(fxCol, 0.78));
        rad.addColorStop(0.5, hexToRgba2d(fxCol, 0.24));
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, w, h);
        for (const deg of [0, 45, 90, 135]) {
          ctx.save();
          ctx.translate(w * 0.5, h * 0.5);
          ctx.rotate((deg * Math.PI) / 180);
          const len = (deg % 90 === 0 ? 0.98 : 0.76) * Math.min(w, h);
          const thick = Math.max(2, (deg % 90 === 0 ? 0.04 : 0.026) * Math.min(w, h));
          const sg = ctx.createLinearGradient(-len / 2, 0, len / 2, 0);
          sg.addColorStop(0, 'rgba(0,0,0,0)');
          sg.addColorStop(0.26, hexToRgba2d(fxCol, 0.7));
          sg.addColorStop(0.5, 'rgba(255,255,255,0.96)');
          sg.addColorStop(0.74, hexToRgba2d(fxCol, 0.7));
          sg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = sg;
          ctx.fillRect(-len / 2, -thick / 2, len, thick);
          ctx.restore();
        }
      } else if (variant === 'diagonal-spotlight') {
        ctx.beginPath();
        ctx.moveTo(w * 0.40, 0);
        ctx.lineTo(w * 0.60, 0);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        const cg = ctx.createLinearGradient(0, 0, 0, h);
        cg.addColorStop(0, 'rgba(255,255,255,0.68)');
        cg.addColorStop(0.30, hexToRgba2d(fxCol, 0.50));
        cg.addColorStop(0.68, hexToRgba2d(fxCol, 0.16));
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(w * 0.46, 0);
        ctx.lineTo(w * 0.54, 0);
        ctx.lineTo(w * 0.74, h);
        ctx.lineTo(w * 0.26, h);
        ctx.closePath();
        const icg = ctx.createLinearGradient(0, 0, 0, h);
        icg.addColorStop(0, 'rgba(255,255,255,0.92)');
        icg.addColorStop(0.24, hexToRgba2d(fxCol, 0.76));
        icg.addColorStop(0.62, hexToRgba2d(fxCol, 0.22));
        icg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = icg;
        ctx.fill();
      } else if (variant === 'spotlight-cone') {
        ctx.beginPath();
        ctx.moveTo(w * 0.36, 0);
        ctx.lineTo(w * 0.64, 0);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        const cg = ctx.createLinearGradient(0, 0, 0, h);
        cg.addColorStop(0, hexToRgba2d(fxCol, 0.65));
        cg.addColorStop(0.5, hexToRgba2d(fxCol, 0.22));
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.fill();
      } else if (variant === 'flare-anamorphic' || variant === 'flare-anamorphic-gold') {
        const streak = ctx.createLinearGradient(0, h * 0.5, w, h * 0.5);
        streak.addColorStop(0, 'rgba(0,0,0,0)');
        streak.addColorStop(0.35, hexToRgba2d(fxCol, 0.72));
        streak.addColorStop(0.5, 'rgba(255,255,255,0.98)');
        streak.addColorStop(0.65, hexToRgba2d(fxCol, 0.72));
        streak.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = streak;
        ctx.fillRect(0, h * 0.45, w, Math.max(3, h * 0.1));
        const core = ctx.createRadialGradient(w * 0.5, h * 0.5, 1, w * 0.5, h * 0.5, Math.min(w, h) * 0.34);
        core.addColorStop(0, 'rgba(255,255,255,0.98)');
        core.addColorStop(0.32, hexToRgba2d(fxCol, 0.7));
        core.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = core;
        ctx.fillRect(0, 0, w, h);
      } else {
        const rad = ctx.createRadialGradient(w * 0.5, h * 0.5, 1, w * 0.5, h * 0.5, Math.min(w, h) * 0.5);
        rad.addColorStop(0, 'rgba(255,255,255,0.95)');
        rad.addColorStop(0.24, hexToRgba2d(fxCol, 0.7));
        rad.addColorStop(0.55, hexToRgba2d(fxCol, 0.22));
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, w, h);
        const hStreak = ctx.createLinearGradient(0, h * 0.5, w, h * 0.5);
        hStreak.addColorStop(0, 'rgba(0,0,0,0)');
        hStreak.addColorStop(0.5, 'rgba(255,255,255,0.9)');
        hStreak.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = hStreak;
        ctx.fillRect(w * 0.04, h * 0.47, w * 0.92, Math.max(2, h * 0.06));
      }
    }

    ctx.restore();
  }

  // Foreground Atmosphere / Stage Smoke / Embers rendered above portraits
  if (!transparentBackground && !asOverlay && art.background.frontEffect && art.background.frontEffect !== 'none') {
    const fe = art.background.frontEffect;
    const fCol = art.background.frontEffectColor ?? '#e2e8f0';
    const fInten = Math.max(0, Math.min(1, art.background.frontEffectIntensity ?? 0.72));
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = fInten;
    if (fe === 'stage-smoke') {
      const sg1 = ctx.createRadialGradient(width * 0.25, height * 0.94, 8, width * 0.25, height * 0.94, width * 0.55);
      sg1.addColorStop(0, hexToRgba2d(fCol, 0.52));
      sg1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg1;
      ctx.fillRect(0, height * 0.52, width, height * 0.48);
      const sg2 = ctx.createRadialGradient(width * 0.76, height * 0.94, 8, width * 0.76, height * 0.94, width * 0.55);
      sg2.addColorStop(0, hexToRgba2d(fCol, 0.46));
      sg2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg2;
      ctx.fillRect(0, height * 0.52, width, height * 0.48);
    } else if (fe === 'embers' || fe === 'gold-dust' || fe === 'twinkling-stars') {
      for (const p of FX_PARTICLE_SEEDS) {
        ctx.save();
        ctx.globalAlpha *= p.alpha;
        ctx.shadowColor = fCol;
        ctx.shadowBlur = p.r * 5 * (width / 1080);
        ctx.fillStyle = fe === 'twinkling-stars' ? '#ffffff' : fCol;
        ctx.beginPath();
        ctx.arc(p.x * width, p.y * height, Math.max(1.8, p.r * 1.45 * (width / 1080)), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (fe === 'lens-flares') {
      const fg = ctx.createRadialGradient(width * 0.85, height * 0.22, 4, width * 0.85, height * 0.22, width * 0.42);
      fg.addColorStop(0, 'rgba(255,255,255,0.85)');
      fg.addColorStop(0.28, hexToRgba2d(fCol, 0.55));
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }

  // Global Cinematic Post-Processing Sandwich (above ALL layers including text)
  if (!transparentBackground && !asOverlay) {
    const bg = art.background;
    const hasAtmosphereFx = Boolean(
      bg.smokeFrontColor || bg.frontFlareColor || typeof bg.atmosphereIntensity === 'number'
    );
    const hasCinemaPost = Boolean(bg.colorGradingColors || hasAtmosphereFx);
    const atmo = Math.max(0, Math.min(1, bg.atmosphereIntensity ?? (hasCinemaPost ? 0.78 : 0)));
    if (hasCinemaPost && atmo > 0.005) {
      const scalePx = width / 1080;
      const smokeCol = bg.smokeFrontColor ?? bg.colorGradingColors?.[0] ?? '#e2e8f0';
      const flareCol = bg.frontFlareColor ?? bg.colorGradingColors?.[0] ?? '#ffb700';
      const gradeA = bg.colorGradingColors?.[0] ?? flareCol;
      const gradeB = bg.colorGradingColors?.[1] ?? '#0a0a0c';

      if (hasAtmosphereFx) {
        // 1. Subtle organic fBm smoke hugging bottom & edges of headline
        const fL = getOrganicSmokeCanvas(smokeCol, 307);
        const fR = getOrganicSmokeCanvas(smokeCol, 409);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        if (fL) {
          ctx.globalAlpha = 0.24 * atmo;
          ctx.drawImage(fL, -width * 0.16, height * 0.44, width * 0.92, height * 0.64);
        }
        if (fR) {
          ctx.save();
          ctx.globalAlpha = 0.21 * atmo;
          ctx.translate(width, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(fR, -width * 0.14, height * 0.48, width * 0.88, height * 0.6);
          ctx.restore();
        }
        // 2. Lateral light leaks
        ctx.globalAlpha = 0.36 * atmo;
        const fl1 = ctx.createRadialGradient(width * 0.04, height * 0.72, 2, width * 0.04, height * 0.72, width * 0.44);
        fl1.addColorStop(0, 'rgba(255,238,200,0.42)');
        fl1.addColorStop(0.32, hexToRgba2d(flareCol, 0.72));
        fl1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fl1;
        ctx.fillRect(0, 0, width, height);

        ctx.globalAlpha = 0.28 * atmo;
        const fl2 = ctx.createRadialGradient(width * 0.98, height * 0.46, 2, width * 0.98, height * 0.46, width * 0.42);
        fl2.addColorStop(0, 'rgba(255,244,224,0.34)');
        fl2.addColorStop(0.34, hexToRgba2d(flareCol, 0.6));
        fl2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fl2;
        ctx.fillRect(0, 0, width, height);

        // 3. ~30% DoF foreground sparks
        const dofSparks = CINEMA_SPARKS.filter((_, idx) => idx % 3 === 0);
        for (const s of dofSparks) {
          ctx.save();
          ctx.translate(s.x * width, s.y * height);
          ctx.rotate((s.rot * Math.PI) / 180);
          ctx.globalAlpha = Math.min(1, s.alpha * 0.62 * atmo);
          ctx.shadowColor = flareCol;
          ctx.shadowBlur = 14 * scalePx;
          ctx.fillStyle = '#fff9e6';
          ctx.beginPath();
          ctx.ellipse(0, 0, Math.max(2.6, s.w * 1.15 * scalePx), Math.max(1.8, s.h * 1.15 * scalePx), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 4. Unified soft-light color grading
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      ctx.globalAlpha = (hasAtmosphereFx ? 0.14 : 0.26) * atmo;
      const cg = ctx.createLinearGradient(0, 0, width * 0.72, height);
      cg.addColorStop(0, gradeA);
      cg.addColorStop(0.48, 'rgba(0,0,0,0)');
      cg.addColorStop(1, gradeB);
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  // Full-Art Surface Texture Pass (matches StudioTextureLayer across all 9 textures & textureOpacity)
  if (
    !transparentBackground &&
    !asOverlay &&
    art.background.textureId &&
    art.background.textureId !== 'none'
  ) {
    const texId = art.background.textureId;
    const texAlpha = Math.max(0, Math.min(1, art.background.textureOpacity ?? 0.22));
    if (texAlpha > 0.005) {
      const texScale = Math.max(0.5, width / 1080);
      if (texId === 'film-grain' || texId === 'analog-noise' || texId === 'editorial-paper' || texId === 'concrete') {
        const grainCanvas = getFilmGrainCanvas();
        if (grainCanvas) {
          const pattern = ctx.createPattern(grainCanvas, 'repeat');
          if (pattern) {
            const tileScale = texId === 'concrete' ? 1.8 * texScale : texId === 'editorial-paper' ? 1.3 * texScale : texScale;
            if (typeof pattern.setTransform === 'function' && typeof DOMMatrix !== 'undefined') {
              pattern.setTransform(new DOMMatrix().scale(tileScale, tileScale));
            }
            ctx.save();
            ctx.globalCompositeOperation =
              texId === 'editorial-paper'
                ? 'multiply'
                : texId === 'film-grain'
                  ? 'soft-light'
                  : 'overlay';
            ctx.globalAlpha =
              texId === 'film-grain'
                ? Math.min(0.28, texAlpha * 0.45)
                : texId === 'analog-noise'
                  ? Math.min(0.24, texAlpha * 0.38)
                  : Math.min(0.5, texAlpha * 0.55);
            ctx.fillStyle = pattern;
            ctx.fillRect(0, 0, width, height);
            ctx.restore();
          }
        }
      } else if (typeof document !== 'undefined') {
        const tileSize =
          texId === 'led-scanline'
            ? 3
            : texId === 'linen'
              ? 4
              : texId === 'brushed-metal'
                ? 5
                : texId === 'dot-mesh'
                  ? 6
                  : 8;
        const tile = document.createElement('canvas');
        tile.width = tileSize;
        tile.height = tileSize;
        const tctx = tile.getContext('2d');
        if (tctx) {
          if (texId === 'led-scanline') {
            tctx.fillStyle = 'rgba(0,0,0,0.5)';
            tctx.fillRect(0, 0, tileSize, 1);
          } else if (texId === 'linen') {
            tctx.fillStyle = 'rgba(255,255,255,0.16)';
            tctx.fillRect(0, 0, tileSize, 1);
            tctx.fillStyle = 'rgba(0,0,0,0.14)';
            tctx.fillRect(0, 0, 1, tileSize);
          } else if (texId === 'dot-mesh') {
            tctx.fillStyle = 'rgba(255,255,255,0.35)';
            tctx.beginPath();
            tctx.arc(tileSize / 2, tileSize / 2, 1.1, 0, Math.PI * 2);
            tctx.fill();
          } else if (texId === 'brushed-metal') {
            tctx.fillStyle = 'rgba(255,255,255,0.12)';
            tctx.fillRect(0, 0, 1, tileSize);
            tctx.fillStyle = 'rgba(0,0,0,0.1)';
            tctx.fillRect(3, 0, 1, tileSize);
          } else if (texId === 'canvas-weave') {
            tctx.strokeStyle = 'rgba(255,255,255,0.12)';
            tctx.lineWidth = 1;
            tctx.beginPath();
            tctx.moveTo(0, tileSize);
            tctx.lineTo(tileSize, 0);
            tctx.stroke();
            tctx.strokeStyle = 'rgba(0,0,0,0.12)';
            tctx.beginPath();
            tctx.moveTo(0, 0);
            tctx.lineTo(tileSize, tileSize);
            tctx.stroke();
          }
          const pattern = ctx.createPattern(tile, 'repeat');
          if (pattern) {
            if (typeof pattern.setTransform === 'function' && typeof DOMMatrix !== 'undefined') {
              pattern.setTransform(new DOMMatrix().scale(texScale, texScale));
            }
            ctx.save();
            ctx.globalCompositeOperation =
              texId === 'led-scanline'
                ? 'source-over'
                : texId === 'linen' || texId === 'canvas-weave'
                  ? 'soft-light'
                  : 'overlay';
            ctx.globalAlpha = texAlpha;
            ctx.fillStyle = pattern;
            ctx.fillRect(0, 0, width, height);
            ctx.restore();
          }
        }
        tile.width = 0;
        tile.height = 0;
      }
    }
  }

  ctx.restore();
}
