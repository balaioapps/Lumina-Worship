import type { StudioFormat } from '../types/studio';

export interface StudioFormatMeta {
  id: StudioFormat;
  label: string;
  shortLabel: string;
  channelHint: string;
  width: number;
  height: number;
  ratio: number; // width / height
  aspectClass: string;
  galleryTwoCol: boolean;
  /** Safe-zone insets in % for editorial / Instagram grid framing */
  safeZone: { top: number; bottom: number; left: number; right: number; label: string };
  /** Base px stage dimensions at 100% zoom inside the editor */
  zoomBaseW: number;
  zoomBaseH: number;
  /** Tailwind classes for fit zoom mode */
  fitClass: string;
  /** Font scale multiplier relative to 16:9 width */
  fontRatioFrom16x9: number;
}

export const STUDIO_FORMAT_ORDER: StudioFormat[] = ['4:5', '1:1', '9:16', '16:9'];

export const STUDIO_FORMATS: Record<StudioFormat, StudioFormatMeta> = {
  '4:5': {
    id: '4:5',
    label: '4:5 Instagram',
    shortLabel: '4:5',
    channelHint: 'Post Feed Retrato',
    width: 1080,
    height: 1350,
    ratio: 0.8,
    aspectClass: 'aspect-[4/5]',
    galleryTwoCol: true,
    safeZone: { top: 8, bottom: 8, left: 7, right: 7, label: 'Área segura · Feed 4:5 (corte 1:1 central)' },
    zoomBaseW: 540,
    zoomBaseH: 675,
    fitClass: 'h-[min(74vh,680px)] aspect-[4/5]',
    fontRatioFrom16x9: 1.45,
  },
  '1:1': {
    id: '1:1',
    label: '1:1 Feed',
    shortLabel: '1:1',
    channelHint: 'Quadrado Social',
    width: 1080,
    height: 1080,
    ratio: 1,
    aspectClass: 'aspect-square',
    galleryTwoCol: true,
    safeZone: { top: 7, bottom: 7, left: 7, right: 7, label: 'Área segura · Feed 1:1' },
    zoomBaseW: 620,
    zoomBaseH: 620,
    fitClass: 'h-[min(72vh,640px)] aspect-square',
    fontRatioFrom16x9: 1.28,
  },
  '9:16': {
    id: '9:16',
    label: '9:16 Story',
    shortLabel: '9:16',
    channelHint: 'Stories / Reels / Live',
    width: 1080,
    height: 1920,
    ratio: 9 / 16,
    aspectClass: 'aspect-[9/16]',
    galleryTwoCol: true,
    safeZone: { top: 12, bottom: 31, left: 6, right: 10, label: 'Área segura · Story / Live 9:16' },
    zoomBaseW: 420,
    zoomBaseH: 747,
    fitClass: 'h-[min(74vh,720px)] aspect-[9/16]',
    fontRatioFrom16x9: 1.75,
  },
  '16:9': {
    id: '16:9',
    label: '16:9 Telão',
    shortLabel: '16:9',
    channelHint: 'Telão / YouTube',
    width: 1920,
    height: 1080,
    ratio: 16 / 9,
    aspectClass: 'aspect-video',
    galleryTwoCol: false,
    safeZone: { top: 6, bottom: 6, left: 5, right: 5, label: 'Área segura · Telão 16:9' },
    zoomBaseW: 880,
    zoomBaseH: 495,
    fitClass: 'w-full max-w-[min(960px,calc(64vh*16/9))] aspect-video',
    fontRatioFrom16x9: 1,
  },
};

export function getStudioFormatMeta(format: StudioFormat): StudioFormatMeta {
  return STUDIO_FORMATS[format] ?? STUDIO_FORMATS['16:9'];
}

/**
 * Matches a width/height pair to the nearest preset using log-ratio distance
 * so tall vertical designs (like 1080×1600 / 2:3 / 9:16 Stories) stay in '9:16'
 * instead of being skewed toward '4:5'.
 */
export function matchClosestStudioFormat(width: number, height: number): StudioFormat {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const logRatio = Math.log(safeW / safeH);
  const candidates: Array<{ fmt: StudioFormat; r: number }> = [
    { fmt: '9:16', r: 9 / 16 },
    { fmt: '4:5', r: 4 / 5 },
    { fmt: '1:1', r: 1 },
    { fmt: '16:9', r: 16 / 9 },
  ];
  candidates.sort(
    (a, b) => Math.abs(Math.log(a.r) - logRatio) - Math.abs(Math.log(b.r) - logRatio)
  );
  return candidates[0].fmt;
}

export interface StudioResolvedDimensions extends StudioFormatMeta {
  isCustom: boolean;
}

/**
 * Returns the exact pixel dimensions and aspect ratio of a StudioArt.
 * When an art carries customWidth/customHeight (e.g. imported PSD), those exact
 * dimensions are preserved across the mobile stage, desktop stage, thumbnails,
 * and final export without distortion or forced format switching.
 */
export function getStudioArtDimensions(
  art: { format: StudioFormat; customWidth?: number; customHeight?: number } | null | undefined
): StudioResolvedDimensions {
  if (!art) {
    return { ...STUDIO_FORMATS['16:9'], isCustom: false };
  }
  const base = getStudioFormatMeta(art.format);
  const cw = typeof art.customWidth === 'number' && Number.isFinite(art.customWidth) ? Math.round(art.customWidth) : 0;
  const ch = typeof art.customHeight === 'number' && Number.isFinite(art.customHeight) ? Math.round(art.customHeight) : 0;
  if (cw > 0 && ch > 0) {
    const ratio = cw / ch;
    const isExactPreset = Math.abs(ratio - base.ratio) < 0.005;
    if (isExactPreset && cw === base.width && ch === base.height) {
      return { ...base, isCustom: false };
    }
    const maxStageH = ratio < 1 ? 700 : ratio === 1 ? 620 : 520;
    const maxStageW = ratio > 1.2 ? 880 : 620;
    let zoomBaseW = maxStageW;
    let zoomBaseH = Math.round(zoomBaseW / ratio);
    if (zoomBaseH > maxStageH) {
      zoomBaseH = maxStageH;
      zoomBaseW = Math.round(zoomBaseH * ratio);
    }
    return {
      ...base,
      width: cw,
      height: ch,
      ratio,
      shortLabel: isExactPreset ? base.shortLabel : `${cw}×${ch}`,
      label: isExactPreset ? base.label : `${cw}×${ch} (Original)`,
      zoomBaseW,
      zoomBaseH,
      isCustom: !isExactPreset,
    };
  }
  return { ...base, isCustom: false };
}

export interface StudioBottomFadeStop {
  offset: number; // 0..1
  alpha: number; // 0..1
}

/**
 * Computes smooth cubic-eased alpha stops for the 'fade-bottom' portrait mask.
 * Shared between CSS live canvas (StudioArtCanvas) and 2D Canvas export (studioCanvas2d)
 * so preview and exported PNG/JPG match pixel-for-pixel.
 */
export function computeBottomFadeStops(
  fadeStartPct?: number,
  fadeSoftnessPct?: number
): StudioBottomFadeStop[] {
  const start = Math.max(10, Math.min(85, fadeStartPct ?? 38)) / 100;
  const softness = Math.max(10, Math.min(75, fadeSoftnessPct ?? 52)) / 100;
  const end = Math.min(1, start + softness);
  const span = Math.max(0.05, end - start);

  return [
    { offset: 0, alpha: 1 },
    { offset: Number(start.toFixed(3)), alpha: 1 },
    { offset: Number(Math.min(1, start + span * 0.28).toFixed(3)), alpha: 0.74 },
    { offset: Number(Math.min(1, start + span * 0.56).toFixed(3)), alpha: 0.36 },
    { offset: Number(Math.min(1, start + span * 0.82).toFixed(3)), alpha: 0.08 },
    { offset: Number(end.toFixed(3)), alpha: 0 },
    ...(end < 0.999 ? [{ offset: 1, alpha: 0 }] : []),
  ];
}

export function getImageMaskClipCss(
  mask: string | undefined,
  fadeOpts?: { start?: number; softness?: number }
): {
  borderRadius?: string;
  clipPath?: string;
  maskImage?: string;
  WebkitMaskImage?: string;
} {
  switch (mask) {
    case 'rounded':
      return { borderRadius: '12%' };
    case 'circle':
      return { borderRadius: '9999px' };
    case 'arch':
      return { borderRadius: '9999px 9999px 8% 8%' };
    case 'pill':
      return { borderRadius: '9999px' };
    case 'diamond':
      return { clipPath: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)' };
    case 'fade-bottom': {
      const stops = computeBottomFadeStops(fadeOpts?.start, fadeOpts?.softness);
      const stopStr = stops
        .map((s) => {
          const pct = `${(s.offset * 100).toFixed(1)}%`;
          if (s.alpha >= 0.99) return `#000 ${pct}`;
          if (s.alpha <= 0.005) return `transparent ${pct}`;
          return `rgba(0,0,0,${s.alpha}) ${pct}`;
        })
        .join(', ');
      const grad = `linear-gradient(to bottom, ${stopStr})`;
      return { maskImage: grad, WebkitMaskImage: grad };
    }
    case 'fade-vertical': {
      const grad =
        'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.75) 14%, #000 32%, #000 62%, rgba(0,0,0,0.45) 84%, transparent 100%)';
      return { maskImage: grad, WebkitMaskImage: grad };
    }
    case 'fade-radial': {
      const grad =
        'radial-gradient(ellipse 68% 72% at 50% 45%, #000 34%, rgba(0,0,0,0.68) 64%, transparent 98%)';
      return { maskImage: grad, WebkitMaskImage: grad };
    }
    case 'vignette': {
      const grad =
        'radial-gradient(ellipse 84% 84% at 50% 48%, #000 54%, rgba(0,0,0,0.5) 84%, transparent 100%)';
      return { maskImage: grad, WebkitMaskImage: grad };
    }
    case 'squircle':
      return { borderRadius: '24%' };
    case 'hexagon':
      return { clipPath: 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)' };
    default:
      return {};
  }
}

export const IMAGE_MASK_OPTIONS: Array<{
  id:
    | 'none'
    | 'fade-bottom'
    | 'fade-radial'
    | 'fade-vertical'
    | 'vignette'
    | 'rounded'
    | 'squircle'
    | 'circle'
    | 'arch'
    | 'pill'
    | 'diamond'
    | 'hexagon';
  label: string;
}> = [
  { id: 'none', label: 'Original' },
  { id: 'fade-bottom', label: 'Degradê Base' },
  { id: 'fade-radial', label: 'Halo Suave' },
  { id: 'fade-vertical', label: 'Topo & Base' },
  { id: 'vignette', label: 'Vinheta Foto' },
  { id: 'rounded', label: 'Cartão' },
  { id: 'squircle', label: 'Superelipse' },
  { id: 'circle', label: 'Círculo' },
  { id: 'arch', label: 'Arco' },
  { id: 'pill', label: 'Pílula' },
  { id: 'diamond', label: 'Losango' },
  { id: 'hexagon', label: 'Hexágono' },
];


