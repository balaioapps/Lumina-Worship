import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import QRCode from 'qrcode';
import { buildPatternDataUri } from '../../data/studioBackgrounds';
import { getStudioAssetById } from '../../data/studioAssetPack';
import { resolveStudioFontCss } from '../../data/studioFonts';
import { getStudioGraphicById } from '../../data/studioGraphics';
import { getThemeById } from '../../data/themes';
import { useCustomMediaUrl } from '../../hooks/useCustomMediaUrl';
import { buildInstagramUrl, formatInstagramDisplay } from '../../lib/instagramLink';
import { buildPixBrCode } from '../../lib/pixBrCode';
import {
  buildCutoutCacheKey,
  getCachedCutoutDataUrl,
  requestCutoutDataUrl,
} from '../../lib/studioCutout';
import { computeNormalizedBlockCqw } from '../../lib/studioBlockText';
import {
  ensureExtraFontsForArt,
  subscribeExtraFontLoaded,
} from '../../lib/studioFontPackLoader';
import {
  buildSvgArcPath,
  buildSvgCirclePath,
  computeArcCurveGeometry,
  computeConcentricArcRadius,
  computeSvgLinearGradientCoords,
  normalizeCurveRadiusPct,
} from '../../lib/studioCurvedText';
import {
  buildStyledTextSegments,
  hasTextAccentRuns,
  splitSegmentsByNewline,
  type StudioTextSegment,
} from '../../lib/studioTextRuns';
import {
  buildAsymmetricSmokeCss,
  getFilmGrainTileDataUrl,
  getOrganicSmokeDataUrl,
} from '../../lib/studioFilmGrain';
import {
  buildRibbonSurfaceCss,
  buildSealSurfaceCss,
  computeNewYearClockAngles,
  getGoldSilkCornersDataUrl,
  getOrnateGoldClockDialDataUrl,
  rgbaFromHex,
  shadeHex,
} from '../../lib/studioRealisticMaterials';
import {
  buildImagePolishCacheKey,
  getCachedEnhancedDataUrl,
  getGrainTileSizePx,
  getImageGrainDataUrl,
  hasFilmGrain,
  hasPixelPolish,
  requestEnhancedDataUrl,
} from '../../lib/studioImageEnhance';
import { getImageMaskClipCss, getStudioArtDimensions } from '../../lib/studioFormats';
import { isCanvasPassthroughOverlay } from '../../lib/studioHitTest';
import {
  CINEMA_EDGE_FLARES,
  CINEMA_MICRO_DOTS,
  CINEMA_SPARKS,
  getStudioMetalSpec,
} from '../../lib/studioMetalFx';
import {
  buildDuotoneCacheKey,
  detectImageUrlTransparency,
  getCachedDuotoneDataUrl,
  getCachedUrlTransparency,
  requestDuotoneDataUrl,
  resolveImageTint,
} from '../../lib/studioPhotoEffects';
import { buildSpeakerSilhouetteSvgDataUri } from '../../lib/studioPlaceholders';
import {
  STUDIO_FX_VARIANT_META,
  type StudioAnimEasing,
  type StudioArt,
  type StudioLayer,
  type StudioLayerStyle,
  type StudioOverlayEffectId,
  type StudioSnapGuide,
  type StudioTextureId,
} from '../../types/studio';
import type { InstagramConfig, PixOfferConfig } from '../../types/worship';
import { AtmosphericCanvas } from '../projector/AtmosphericCanvas';

export interface StudioArtCanvasProps {
  art: StudioArt;
  pixConfig?: PixOfferConfig;
  instagramConfig?: InstagramConfig;
  churchLogoId?: string | null;
  churchName?: string;
  /** Change this number to replay entrance animations cleanly */
  replayKey?: number;
  /** Epoch ms when the countdown duration mode started (defaults to mount time) */
  countdownStartedAt?: number;
  /** If true, disables pointer-events on inner content & softens heavy FX */
  isPreview?: boolean;
  /** Optional editor overlay rendered inside the scaled coordinate space */
  renderLayerOverlay?: (layer: StudioLayer) => ReactNode;
  /** Currently selected layer IDs (keeps selected overlays interactive on canvas) */
  selectedLayerIds?: string[];
  /** Optional stage-level overlay (e.g. safe zone guides, snap lines) */
  stageOverlay?: ReactNode;
  /** Active magnetic snap guide lines */
  snapGuides?: StudioSnapGuide[];
  /** If true, suppresses animations (e.g., ultra-small static thumbnails) */
  disableAnimations?: boolean;
  /** Layer ID currently in inline double-click text edit mode */
  editingLayerId?: string | null;
  /** Commits edited inline text */
  onFinishInlineEdit?: (layerId: string, nextText: string) => void;
  /** Cancels inline editing without saving */
  onCancelInlineEdit?: () => void;
}

function hexToRgba(hex: string | undefined, alpha: number): string {
  if (!hex) return `rgba(15, 23, 42, ${alpha})`;
  const trimmed = hex.trim();
  if (trimmed.startsWith('rgba(') || trimmed.startsWith('rgb(') || trimmed === 'transparent') {
    return trimmed;
  }
  const clean = trimmed.replace('#', '');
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
    return `rgba(15, 23, 42, ${alpha})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${p(hrs)}:${p(mins)}:${p(secs)}`;
  return `${p(mins)}:${p(secs)}`;
}

const ENTRANCE_KEYFRAMES: Record<StudioLayer['anim']['entrance'], string | null> = {
  none: null,
  fade: 'studio-enter-fade',
  rise: 'studio-enter-rise',
  drop: 'studio-enter-drop',
  'slide-left': 'studio-enter-slide-left',
  'slide-right': 'studio-enter-slide-right',
  'slide-up-big': 'studio-enter-slide-up-big',
  'slide-down-big': 'studio-enter-slide-down-big',
  zoom: 'studio-enter-zoom',
  'zoom-out': 'studio-enter-zoom-out',
  'blur-in': 'studio-enter-blur',
  'blur-rise': 'studio-enter-blur-rise',
  pop: 'studio-enter-pop',
  'bounce-in': 'studio-enter-bounce-in',
  'elastic-up': 'studio-enter-elastic-up',
  'flip-x': 'studio-enter-flip-x',
  'flip-y': 'studio-enter-flip-y',
  'rotate-in': 'studio-enter-rotate-in',
  'tilt-in': 'studio-enter-tilt-in',
  'swing-in': 'studio-enter-swing-in',
  'wipe-right': 'studio-enter-wipe-right',
  'wipe-left': 'studio-enter-wipe-left',
  'wipe-up': 'studio-enter-wipe-up',
  'wipe-down': 'studio-enter-wipe-down',
  'iris-in': 'studio-enter-iris-in',
  'tracking-in': 'studio-enter-tracking-in',
  'glitch-in': 'studio-enter-glitch-in',
  'glow-reveal': 'studio-enter-glow-reveal',
};

const LOOP_KEYFRAMES: Record<StudioLayer['anim']['loop'], string | null> = {
  none: null,
  float: 'studio-loop-float',
  'float-wide': 'studio-loop-float-wide',
  pulse: 'studio-loop-pulse',
  heartbeat: 'studio-loop-heartbeat',
  breathe: 'studio-loop-breathe',
  sway: 'studio-loop-sway',
  pendulum: 'studio-loop-pendulum',
  shimmer: 'studio-loop-shimmer',
  'glow-pulse': 'studio-loop-glow-pulse',
  'neon-flicker': 'studio-loop-neon-flicker',
  drift: 'studio-loop-drift',
  orbit: 'studio-loop-orbit',
  'spin-slow': 'studio-loop-spin-slow',
  'spin-reverse': 'studio-loop-spin-reverse',
  'bounce-soft': 'studio-loop-bounce-soft',
  wobble: 'studio-loop-wobble',
  'tilt-3d': 'studio-loop-tilt-3d',
  'wave-y': 'studio-loop-wave-y',
  'zoom-kenburns': 'studio-loop-kenburns',
  'pan-x': 'studio-loop-pan-x',
  'flash-soft': 'studio-loop-flash-soft',
  'rubber-soft': 'studio-loop-rubber-soft',
  sparkle: 'studio-loop-sparkle',
};

function easingCss(easing?: StudioAnimEasing): string {
  switch (easing) {
    case 'elastic':
      return 'cubic-bezier(0.34, 1.56, 0.64, 1)';
    case 'snappy':
      return 'cubic-bezier(0.22, 1, 0.36, 1)';
    case 'linear':
      return 'linear';
    default:
      return 'cubic-bezier(0.16, 1, 0.3, 1)';
  }
}

function hasCustomTextShadow(style: StudioLayerStyle): boolean {
  return (
    typeof style.textShadowOffsetX === 'number' ||
    typeof style.textShadowOffsetY === 'number' ||
    typeof style.textShadowBlur === 'number' ||
    typeof style.textShadowColor === 'string' ||
    typeof style.textShadowOpacity === 'number'
  );
}

function buildTextShadowCss(style: StudioLayerStyle): string | undefined {
  const parts: string[] = [];
  const shadowMode = style.textShadowStyle ?? (style.textShadow ? 'soft' : 'none');

  if (hasCustomTextShadow(style)) {
    const ox = style.textShadowOffsetX ?? 0;
    const oy = style.textShadowOffsetY ?? 4;
    const blur = Math.max(0, style.textShadowBlur ?? 16);
    const col = hexToRgba(style.textShadowColor ?? '#000000', style.textShadowOpacity ?? 0.65);
    parts.push(`${ox}px ${oy}px ${blur}px ${col}`);
  } else {
    switch (shadowMode) {
      case 'soft':
        parts.push('0 4px 22px rgba(0,0,0,0.58)');
        break;
      case 'deep':
        parts.push('0 6px 28px rgba(0,0,0,0.82), 0 2px 8px rgba(0,0,0,0.65)');
        break;
      case 'hard':
        parts.push('0.06em 0.06em 0 rgba(0,0,0,0.85)');
        break;
      case '3d':
        parts.push(
          '0.02em 0.02em 0 rgba(0,0,0,0.55), 0.04em 0.04em 0 rgba(0,0,0,0.48), 0.06em 0.06em 0 rgba(0,0,0,0.42), 0.08em 0.08em 10px rgba(0,0,0,0.55)'
        );
        break;
      case 'long':
        parts.push(
          '0.03em 0.03em 0 rgba(0,0,0,0.42), 0.06em 0.06em 0 rgba(0,0,0,0.34), 0.09em 0.09em 0 rgba(0,0,0,0.26), 0.12em 0.12em 0 rgba(0,0,0,0.18), 0.15em 0.15em 14px rgba(0,0,0,0.32)'
        );
        break;
      case 'neon': {
        const gc = style.textGlowColor ?? '#22d3ee';
        const gs = Math.max(8, style.textGlowSize ?? 20);
        parts.push(`0 0 ${Math.round(gs * 0.35)}px ${gc}, 0 0 ${gs}px ${gc}, 0 0 ${Math.round(gs * 1.9)}px ${gc}`);
        break;
      }
      case 'double':
        parts.push('0.05em 0.05em 0 rgba(0,0,0,0.75), -0.03em -0.03em 0 rgba(255,255,255,0.22)');
        break;
      case 'retro':
        parts.push('0.06em 0.06em 0 #ec4899, 0.11em 0.11em 0 #06b6d4');
        break;
      case 'none':
      default:
        break;
    }
  }

  if (shadowMode !== 'neon' && style.textGlowSize && style.textGlowSize > 0) {
    const gc = style.textGlowColor ?? style.color ?? '#ffffff';
    parts.push(`0 0 ${style.textGlowSize}px ${gc}`);
  }

  return parts.length ? parts.join(', ') : undefined;
}

function StudioCurvedText({
  layer,
  isVertical,
  artRatio,
}: {
  layer: StudioLayer;
  isVertical: boolean;
  artRatio: number;
}) {
  const instanceUid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const style = layer.style;
  const curveMode = style.textCurveMode ?? 'arc';
  const curve = Math.max(-100, Math.min(100, style.textCurve ?? 0));
  const raw = layer.text ?? '';
  const hasRuns = hasTextAccentRuns(style);

  const styledLines: Array<StudioTextSegment[] | null> = useMemo(() => {
    if (!hasRuns) return [];
    const segs = buildStyledTextSegments(raw, style);
    return splitSegmentsByNewline(segs);
  }, [hasRuns, raw, style]);

  const plainLines = useMemo(() => {
    const full = style.uppercase ? raw.toUpperCase() : raw;
    const parts = full.split('\n');
    return parts.length > 0 ? parts : [''];
  }, [raw, style.uppercase]);

  const basePathId = `curve-${instanceUid}`;
  const gradId = `cgrad-${instanceUid}`;
  const metal = getStudioMetalSpec(style.textMetalStyle);
  const gradStops = metal ? metal.gradientStops : style.textGradient;
  const hasGrad = Boolean(gradStops && gradStops.length >= 2);
  const strokeW = style.textStrokeWidth ?? 0;

  const isCircle = curveMode === 'circle';
  const boxWPct = Math.max(2, layer.width || 40);
  const boxHPct = Math.max(2, layer.height || 10);
  const safeRatio = Math.max(0.2, artRatio || 1);

  // Match exact layer aspect ratio in arc mode so font size never shrinks via preserveAspectRatio
  const vbW = 1000;
  const vbH = isCircle
    ? 1000
    : Math.max(20, Math.round(1000 * ((boxHPct / safeRatio) / boxWPct)));

  const minSidePct = Math.max(4, Math.min(boxWPct, boxHPct / safeRatio));
  const baseFsCqw = style.fontSizeCqw ?? (isVertical ? 5.6 : 2.8);
  const fs = isCircle
    ? Math.max(12, Math.min(360, baseFsCqw * (1000 / minSidePct)))
    : Math.max(14, Math.min(420, baseFsCqw * (1000 / boxWPct)));

  const lineStep = fs * (style.lineHeight ?? 1.15);
  const lineCount = isCircle ? 1 : Math.max(1, hasRuns ? styledLines.length : plainLines.length);

  const linePaths = useMemo(() => {
    if (isCircle) {
      const circleRadius = normalizeCurveRadiusPct(style.textCurveRadius) * 10;
      const circleRot = (curve / 100) * 180;
      return [
        {
          id: `${basePathId}-0`,
          d: buildSvgCirclePath(500, 500, circleRadius, circleRot),
        },
      ];
    }
    const geo = computeArcCurveGeometry(vbW, vbH, curve);
    return Array.from({ length: lineCount }, (_, idx) => {
      const rLine = computeConcentricArcRadius(geo.radius, idx, lineCount, lineStep, geo.sign);
      return {
        id: `${basePathId}-${idx}`,
        d: buildSvgArcPath(geo.cx, geo.centerY, rLine, geo.sign, geo.halfSweep),
      };
    });
  }, [basePathId, curve, isCircle, lineCount, lineStep, style.textCurveRadius, vbH, vbW]);

  const gradCoords = useMemo(() => {
    const angle = metal ? metal.angle : style.textGradientAngle ?? 180;
    return computeSvgLinearGradientCoords(vbW, vbH, angle);
  }, [metal, style.textGradientAngle, vbH, vbW]);

  const filterCss = (() => {
    if (hasCustomTextShadow(style)) {
      const ox = style.textShadowOffsetX ?? 0;
      const oy = style.textShadowOffsetY ?? 4;
      const blur = Math.max(0, (style.textShadowBlur ?? 16) * 0.5);
      const col = hexToRgba(style.textShadowColor ?? '#000000', style.textShadowOpacity ?? 0.65);
      return `drop-shadow(${ox}px ${oy}px ${blur}px ${col})`;
    }
    if (style.textGlowSize && style.textGlowSize > 0) {
      return `drop-shadow(0 0 ${Math.round(style.textGlowSize * 0.7)}px ${style.textGlowColor ?? metal?.glowColor ?? style.color ?? '#ffffff'})`;
    }
    if (metal) {
      return `drop-shadow(0 3px 10px rgba(0,0,0,0.68))`;
    }
    if (style.textShadowStyle && style.textShadowStyle !== 'none') {
      return 'drop-shadow(0 4px 12px rgba(0,0,0,0.6))';
    }
    return undefined;
  })();

  const effect = style.textEffect ?? 'none';
  const effThickness = Math.max(1, Math.min(10, style.textEffectThickness ?? 3));
  const effOffset = Math.max(1, Math.min(15, style.textEffectOffset ?? 6));
  const effColor =
    style.textEffectColor ?? (effect === 'glitch' ? '#ff006e' : style.color ?? '#fbbf24');
  const baseFill = hasGrad ? `url(#${gradId})` : style.color ?? '#ffffff';
  const outlineCol = style.color && style.color !== 'transparent' ? style.color : '#ffffff';
  const offPx = effOffset * fs * 0.015;
  const textFontStyle: CSSProperties = {
    fontFamily: resolveStudioFontCss(style.fontFamily ?? 'sans'),
    fontSize: `${fs}px`,
    fontWeight: style.fontWeight ?? 700,
    fontStyle: style.italic ? 'italic' : 'normal',
    letterSpacing: style.letterSpacingEm ? `${style.letterSpacingEm}em` : undefined,
    wordSpacing: style.wordSpacingEm ? `${style.wordSpacingEm}em` : undefined,
  };

  // In circle mode join multiple lines cleanly with a space so the 360° ring never drops lines
  const circleJoinedText = isCircle ? plainLines.join(' ') : '';
  const circleJoinedSegs = useMemo(() => {
    if (!isCircle || !hasRuns) return null;
    const flat: StudioTextSegment[] = [];
    styledLines.forEach((lineSegs, idx) => {
      if (idx > 0) flat.push({ text: ' ', isAccent: false, start: 0, end: 1 });
      if (lineSegs) flat.push(...lineSegs);
    });
    return flat;
  }, [hasRuns, isCircle, styledLines]);

  const renderLineContent = (lineIdx: number, allowSegmentColor: boolean) => {
    if (isCircle) {
      if (circleJoinedSegs) {
        return circleJoinedSegs.map((seg, sIdx) => (
          <tspan
            key={sIdx}
            style={{
              fontFamily: seg.fontFamily ? resolveStudioFontCss(seg.fontFamily) : undefined,
            }}
            fill={allowSegmentColor ? seg.color || undefined : undefined}
          >
            {seg.text}
          </tspan>
        ));
      }
      return circleJoinedText;
    }
    if (hasRuns) {
      const segs = styledLines[lineIdx] ?? [];
      return segs.map((seg, sIdx) => (
        <tspan
          key={sIdx}
          style={{
            fontFamily: seg.fontFamily ? resolveStudioFontCss(seg.fontFamily) : undefined,
          }}
          fill={allowSegmentColor ? seg.color || undefined : undefined}
        >
          {seg.text}
        </tspan>
      ));
    }
    return plainLines[lineIdx] ?? '';
  };

  const renderPlainLineText = (lineIdx: number) => {
    if (isCircle) return circleJoinedText;
    if (hasRuns) return (styledLines[lineIdx] ?? []).map((s) => s.text).join('');
    return plainLines[lineIdx] ?? '';
  };

  const mainStrokeWidth =
    effect === 'hollow' || effect === 'splice'
      ? Math.max(1.5, effThickness * fs * 0.032)
      : strokeW > 0
        ? Math.max(1.2, strokeW * fs * 0.045)
        : metal
          ? Math.max(1, fs * 0.02)
          : undefined;

  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      preserveAspectRatio="xMidYMid meet"
      className="h-full w-full overflow-visible"
      style={{ filter: filterCss }}
    >
      <defs>
        {linePaths.map((lp) => (
          <path key={lp.id} id={lp.id} d={lp.d} fill="none" />
        ))}
        {hasGrad && gradStops && (
          <linearGradient
            id={gradId}
            gradientUnits="userSpaceOnUse"
            x1={gradCoords.x1}
            y1={gradCoords.y1}
            x2={gradCoords.x2}
            y2={gradCoords.y2}
          >
            {gradStops.map((stop, idx) => (
              <stop
                key={idx}
                offset={`${Math.round((idx / Math.max(1, gradStops.length - 1)) * 100)}%`}
                stopColor={stop}
              />
            ))}
          </linearGradient>
        )}
      </defs>
      {linePaths.map((lp, lineIdx) => {
        const plainLine = renderPlainLineText(lineIdx);
        return (
          <g key={lp.id}>
            {metal && (
              <text
                fill={metal.extrudeColor}
                dominantBaseline="central"
                transform={`translate(${(fs * 0.035).toFixed(2)}, ${(fs * 0.045).toFixed(2)})`}
                style={textFontStyle}
              >
                <textPath href={`#${lp.id}`} startOffset="50%" textAnchor="middle">
                  {plainLine}
                </textPath>
              </text>
            )}
            {effect === 'splice' && (
              <text
                fill={effColor}
                dominantBaseline="central"
                transform={`translate(${offPx.toFixed(2)}, ${offPx.toFixed(2)})`}
                style={textFontStyle}
              >
                <textPath href={`#${lp.id}`} startOffset="50%" textAnchor="middle">
                  {plainLine}
                </textPath>
              </text>
            )}
            {effect === 'echo' && (
              <>
                <text
                  fill={effColor}
                  opacity={0.26}
                  dominantBaseline="central"
                  transform={`translate(${(offPx * 2).toFixed(2)}, ${(offPx * 2).toFixed(2)})`}
                  style={textFontStyle}
                >
                  <textPath href={`#${lp.id}`} startOffset="50%" textAnchor="middle">
                    {plainLine}
                  </textPath>
                </text>
                <text
                  fill={effColor}
                  opacity={0.54}
                  dominantBaseline="central"
                  transform={`translate(${offPx.toFixed(2)}, ${offPx.toFixed(2)})`}
                  style={textFontStyle}
                >
                  <textPath href={`#${lp.id}`} startOffset="50%" textAnchor="middle">
                    {plainLine}
                  </textPath>
                </text>
              </>
            )}
            {effect === 'glitch' && (
              <>
                <text
                  fill="#00f5ff"
                  opacity={0.85}
                  dominantBaseline="central"
                  transform={`translate(${(-offPx).toFixed(2)}, ${(-offPx * 0.35).toFixed(2)})`}
                  style={textFontStyle}
                >
                  <textPath href={`#${lp.id}`} startOffset="50%" textAnchor="middle">
                    {plainLine}
                  </textPath>
                </text>
                <text
                  fill={effColor}
                  opacity={0.85}
                  dominantBaseline="central"
                  transform={`translate(${offPx.toFixed(2)}, ${(offPx * 0.35).toFixed(2)})`}
                  style={textFontStyle}
                >
                  <textPath href={`#${lp.id}`} startOffset="50%" textAnchor="middle">
                    {plainLine}
                  </textPath>
                </text>
              </>
            )}
            <text
              dominantBaseline="central"
              fill={effect === 'hollow' || effect === 'splice' ? 'none' : baseFill}
              stroke={
                effect === 'hollow' || effect === 'splice'
                  ? outlineCol
                  : strokeW > 0
                    ? style.textStrokeColor ?? '#09090b'
                    : metal
                      ? metal.strokeColor
                      : undefined
              }
              strokeWidth={mainStrokeWidth}
              strokeLinejoin="round"
              style={{
                ...textFontStyle,
                paintOrder:
                  strokeW > 0 || metal || effect === 'hollow' || effect === 'splice'
                    ? 'stroke fill'
                    : undefined,
              }}
            >
              <textPath href={`#${lp.id}`} startOffset="50%" textAnchor="middle">
                {renderLineContent(lineIdx, effect !== 'hollow' && effect !== 'splice')}
              </textPath>
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function buildLayerFilterCss(style: StudioLayerStyle): string | undefined {
  const parts: string[] = [];
  if (typeof style.filterBrightness === 'number' && style.filterBrightness !== 1) {
    parts.push(`brightness(${style.filterBrightness})`);
  }
  if (typeof style.filterContrast === 'number' && style.filterContrast !== 1) {
    parts.push(`contrast(${style.filterContrast})`);
  }
  if (typeof style.filterSaturate === 'number' && style.filterSaturate !== 1) {
    parts.push(`saturate(${style.filterSaturate})`);
  }
  if (typeof style.filterHue === 'number' && style.filterHue !== 0) {
    parts.push(`hue-rotate(${style.filterHue}deg)`);
  }
  if (typeof style.filterBlur === 'number' && style.filterBlur > 0) {
    parts.push(`blur(${style.filterBlur}px)`);
  }
  return parts.length ? parts.join(' ') : undefined;
}

function buildTextInnerStyle(style: StudioLayerStyle): CSSProperties {
  const metal = getStudioMetalSpec(style.textMetalStyle);
  const gradColors = metal ? metal.gradientStops : style.textGradient;
  const hasGrad = Boolean(gradColors && gradColors.length >= 2);
  const strokeW = style.textStrokeWidth ?? 0;
  const shadow = buildTextShadowCss(style);
  const hasHighlight = Boolean(
    style.textHighlightEnabled !== false &&
      style.textHighlightOpacity &&
      style.textHighlightOpacity > 0 &&
      style.textHighlightColor
  );

  const out: CSSProperties = {
    display: hasHighlight ? 'inline' : 'inline-block',
    width: hasHighlight ? undefined : '100%',
  };

  if (hasGrad && gradColors) {
    const stops = gradColors
      .map((c, idx) => `${c} ${Math.round((idx / Math.max(1, gradColors.length - 1)) * 100)}%`)
      .join(', ');
    out.backgroundImage = `linear-gradient(${metal ? metal.angle : style.textGradientAngle ?? 180}deg, ${stops})`;
    out.WebkitBackgroundClip = 'text';
    out.backgroundClip = 'text';
    out.WebkitTextFillColor = 'transparent';
    out.color = 'transparent';
    if (metal) {
      out.filter = `drop-shadow(0 -1px 0 rgba(255,255,255,0.35)) drop-shadow(0 6px 14px rgba(0,0,0,0.68))`;
    } else if (shadow && style.textShadowStyle !== '3d' && style.textShadowStyle !== 'long' && style.textShadowStyle !== 'hard') {
      const dsParts: string[] = [];
      if (hasCustomTextShadow(style)) {
        const ox = style.textShadowOffsetX ?? 0;
        const oy = style.textShadowOffsetY ?? 6;
        const blur = Math.max(0, style.textShadowBlur ?? 18);
        const col = hexToRgba(style.textShadowColor ?? '#000000', style.textShadowOpacity ?? 0.88);
        dsParts.push(`drop-shadow(${ox}px ${oy}px ${blur}px ${col})`);
      } else if (style.textShadowStyle === 'deep') {
        // 2-stage cinematic shadow: tight contact + wide ambient depth
        dsParts.push('drop-shadow(0 6px 10px rgba(0,0,0,0.85))');
        dsParts.push('drop-shadow(0 12px 45px rgba(0,0,0,0.75))');
        // Subtle colored ambient bloom so letters feel lit by the scene
        const bloomCol = style.textGlowColor ?? gradColors[1] ?? gradColors[0];
        dsParts.push(`drop-shadow(0 0 28px ${hexToRgba(bloomCol, 0.36)})`);
      } else if (style.textShadowStyle === 'neon') {
        const gc = style.textGlowColor ?? gradColors[0];
        const gs = Math.max(6, style.textGlowSize ?? 16);
        dsParts.push(`drop-shadow(0 0 ${Math.round(gs * 0.55)}px ${gc})`);
        dsParts.push(`drop-shadow(0 4px 14px rgba(0,0,0,0.85))`);
      } else {
        dsParts.push('drop-shadow(0 5px 16px rgba(0,0,0,0.72))');
      }
      if (style.textGlowSize && style.textGlowSize > 0 && style.textShadowStyle !== 'neon' && style.textShadowStyle !== 'deep') {
        const gc = style.textGlowColor ?? gradColors[0];
        dsParts.push(`drop-shadow(0 0 ${Math.round(style.textGlowSize * 0.65)}px ${gc})`);
      }
      out.filter = dsParts.join(' ');
    }
  } else {
    out.color = style.color ?? '#ffffff';
    if (shadow) out.textShadow = shadow;
  }

  if (strokeW > 0) {
    out.WebkitTextStroke = `${(strokeW * 0.032).toFixed(3)}em ${style.textStrokeColor ?? '#09090b'}`;
    out.paintOrder = 'stroke fill';
  } else if (metal) {
    out.WebkitTextStroke = `0.014em ${metal.strokeColor}`;
    out.paintOrder = 'stroke fill';
  }

  const decParts: string[] = [];
  if (style.underline) decParts.push('underline');
  if (style.strikethrough) decParts.push('line-through');
  if (decParts.length > 0) {
    out.textDecorationLine = decParts.join(' ');
    out.textDecorationThickness = '0.07em';
    out.textUnderlineOffset = '0.14em';
    out.textDecorationColor = hasGrad
      ? gradColors?.[0] ?? '#ffffff'
      : style.color ?? '#ffffff';
  }

  if (hasHighlight && style.textHighlightColor) {
    const padX = style.textHighlightPad ?? 0.34;
    const padY = style.textHighlightPadY ?? 0.08;
    const rad = style.textHighlightRadius ?? 0.16;
    out.backgroundColor = hexToRgba(style.textHighlightColor, style.textHighlightOpacity ?? 0.9);
    out.padding = `${padY}em ${padX}em`;
    out.borderRadius = `${rad}em`;
    out.boxDecorationBreak = 'clone';
    (out as Record<string, unknown>).WebkitBoxDecorationBreak = 'clone';
  }

  return out;
}

function renderStyledSegments(
  text: string,
  style: StudioLayerStyle,
  allowAccentColor: boolean
): ReactNode {
  if (!hasTextAccentRuns(style)) {
    return text;
  }
  const segments = buildStyledTextSegments(text, style);
  return segments.map((seg, idx) => {
    if (!seg.isAccent) {
      return <span key={idx}>{seg.text}</span>;
    }
    const segStyle: CSSProperties = {
      fontFamily: seg.fontFamily ? resolveStudioFontCss(seg.fontFamily) : undefined,
      textTransform: seg.caseTransform || seg.lowercase ? 'none' : undefined,
    };
    if (allowAccentColor && seg.color) {
      segStyle.color = seg.color;
      segStyle.WebkitTextFillColor = seg.color;
      segStyle.backgroundImage = 'none';
      segStyle.WebkitBackgroundClip = 'border-box';
      segStyle.backgroundClip = 'border-box';
    }
    return (
      <span key={idx} style={segStyle}>
        {seg.text}
      </span>
    );
  });
}

function StudioRichTextSpan({
  text,
  style,
}: {
  text: string;
  style: StudioLayerStyle;
}) {
  const effect = style.textEffect ?? 'none';
  const metal = getStudioMetalSpec(style.textMetalStyle);
  const hasGrad = Boolean(metal || (style.textGradient && style.textGradient.length >= 2));
  const needsDual3dExtrude =
    effect === 'none' &&
    hasGrad &&
    (Boolean(metal) ||
      style.textShadowStyle === '3d' ||
      style.textShadowStyle === 'long' ||
      style.textShadowStyle === 'hard');

  const mainContent = renderStyledSegments(text, style, true);
  const ghostContent = renderStyledSegments(text, style, false);

  if (needsDual3dExtrude) {
    const extrudeCol = metal?.extrudeColor ?? '#09090b';
    const glowCol = style.textGlowColor ?? metal?.glowColor ?? style.textGradient?.[0] ?? '#fbbf24';
    const glowSize = style.textGlowSize ?? (metal ? 14 : 0);
    const bevelShadow = metal
      ? `0.02em 0.02em 0 ${extrudeCol}, 0.04em 0.04em 0 ${extrudeCol}, 0.06em 0.07em 12px rgba(0,0,0,0.75)${glowSize > 0 ? `, 0 0 ${glowSize}px ${glowCol}` : ''}`
      : buildTextShadowCss(style);

    return (
      <span className="relative inline-block w-full">
        <span
          aria-hidden="true"
          className="pointer-events-none select-none"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            zIndex: 1,
            color: extrudeCol,
            textShadow: bevelShadow,
          }}
        >
          {ghostContent}
        </span>
        <span style={{ ...buildTextInnerStyle(style), position: 'relative', zIndex: 2 }}>
          {mainContent}
        </span>
      </span>
    );
  }

  if (effect === 'none') {
    return <span style={buildTextInnerStyle(style)}>{mainContent}</span>;
  }

  const thickness = Math.max(1, Math.min(10, style.textEffectThickness ?? 3));
  const offset = Math.max(1, Math.min(15, style.textEffectOffset ?? 6));
  const offEm = (offset * 0.015).toFixed(3);
  const off2Em = (offset * 0.03).toFixed(3);
  const strokeEm = (thickness * 0.024).toFixed(3);
  const baseColor = style.color && style.color !== 'transparent' ? style.color : '#ffffff';
  const secondaryColor =
    style.textEffectColor ??
    (effect === 'glitch' ? '#ff006e' : effect === 'splice' ? '#38bdf8' : baseColor);

  const baseInner = buildTextInnerStyle(style);

  if (effect === 'hollow') {
    const hollowStyle: CSSProperties = {
      ...baseInner,
      backgroundImage: undefined,
      WebkitBackgroundClip: undefined,
      backgroundClip: undefined,
      color: 'transparent',
      WebkitTextFillColor: 'transparent',
      WebkitTextStroke: `${strokeEm}em ${baseColor}`,
      paintOrder: 'stroke fill',
    };
    return <span style={hollowStyle}>{ghostContent}</span>;
  }

  const ghostBase: CSSProperties = {
    position: 'absolute',
    inset: 0,
    width: '100%',
    pointerEvents: 'none',
    userSelect: 'none',
    display: 'inline-block',
  };

  if (effect === 'splice') {
    const frontStyle: CSSProperties = {
      ...baseInner,
      position: 'relative',
      zIndex: 2,
      backgroundImage: undefined,
      WebkitBackgroundClip: undefined,
      backgroundClip: undefined,
      color: 'transparent',
      WebkitTextFillColor: 'transparent',
      WebkitTextStroke: `${strokeEm}em ${baseColor}`,
      paintOrder: 'stroke fill',
      textShadow: undefined,
    };
    return (
      <span className="relative inline-block w-full">
        <span
          aria-hidden="true"
          style={{
            ...ghostBase,
            zIndex: 1,
            color: secondaryColor,
            transform: `translate(${offEm}em, ${offEm}em)`,
          }}
        >
          {ghostContent}
        </span>
        <span style={frontStyle}>{ghostContent}</span>
      </span>
    );
  }

  if (effect === 'echo') {
    return (
      <span className="relative inline-block w-full">
        <span
          aria-hidden="true"
          style={{
            ...ghostBase,
            zIndex: 1,
            color: secondaryColor,
            opacity: 0.26,
            transform: `translate(${off2Em}em, ${off2Em}em)`,
          }}
        >
          {ghostContent}
        </span>
        <span
          aria-hidden="true"
          style={{
            ...ghostBase,
            zIndex: 2,
            color: secondaryColor,
            opacity: 0.54,
            transform: `translate(${offEm}em, ${offEm}em)`,
          }}
        >
          {ghostContent}
        </span>
        <span style={{ ...baseInner, position: 'relative', zIndex: 3 }}>{mainContent}</span>
      </span>
    );
  }

  // glitch
  const yGlitch = (offset * 0.006).toFixed(3);
  return (
    <span className="relative inline-block w-full">
      <span
        aria-hidden="true"
        style={{
          ...ghostBase,
          zIndex: 1,
          color: '#00f5ff',
          opacity: 0.88,
          transform: `translate(-${offEm}em, -${yGlitch}em)`,
        }}
      >
        {ghostContent}
      </span>
      <span
        aria-hidden="true"
        style={{
          ...ghostBase,
          zIndex: 2,
          color: secondaryColor,
          opacity: 0.88,
          transform: `translate(${offEm}em, ${yGlitch}em)`,
        }}
      >
        {ghostContent}
      </span>
      <span style={{ ...baseInner, position: 'relative', zIndex: 3 }}>{mainContent}</span>
    </span>
  );
}

/**
 * Renders multi-line headlines so every line scales independently to share the exact
 * same visual width ("bloco justificado"), preserving tight line-height (0.84–0.88)
 * and generous vertical headroom so Portuguese accents (Ã, Ç, Õ) never clip.
 */
function StudioBlockJustifiedText({
  layer,
  isVertical,
}: {
  layer: StudioLayer;
  isVertical: boolean;
}) {
  const [fontsTick, setFontsTick] = useState(0);

  useEffect(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) return;
    let active = true;
    void document.fonts.ready.then(() => {
      if (active) setFontsTick((t) => t + 1);
    });
    const unsubExtra = subscribeExtraFontLoaded(() => {
      if (active) setFontsTick((t) => t + 1);
    });
    return () => {
      active = false;
      unsubExtra();
    };
  }, []);

  const rawText = layer.style.uppercase ? (layer.text ?? '').toUpperCase() : layer.text ?? '';
  const lines = useMemo(() => rawText.split('\n').filter((l) => l.trim().length > 0), [rawText]);
  const fontCss = resolveStudioFontCss(layer.style.fontFamily ?? 'anton');
  const fontWeight = layer.style.fontWeight ?? 400;
  const letterSpacingEm = layer.style.letterSpacingEm ?? 0.01;
  const baseLineHeight = Math.max(0.82, Math.min(1.18, layer.style.lineHeight ?? 0.86));

  const fittedLines = useMemo(() => {
    void fontsTick;
    return computeNormalizedBlockCqw({
      lines,
      containerWidthRatio: Math.max(0.18, Math.min(0.98, layer.width / 100)),
      fontCss,
      fontWeight,
      italic: layer.style.italic,
      letterSpacingEm,
      maxLineCqw: isVertical ? 28 : 20,
    });
  }, [fontsTick, lines, layer.width, fontCss, fontWeight, layer.style.italic, letterSpacingEm, isVertical]);

  return (
    <div className="flex w-full flex-col items-center justify-center overflow-visible">
      {fittedLines.map((item, idx) => (
        <span
          key={`${idx}-${item.line}`}
          className="block w-full overflow-visible whitespace-nowrap text-center"
          style={{
            fontSize: `${item.fontSizeCqw}cqw`,
            lineHeight: baseLineHeight,
            // Preserve crisp ascender room for Portuguese diacritics (~, ´, ^) on top line
            paddingTop: idx === 0 ? '0.18em' : '0.09em',
            paddingBottom: idx === fittedLines.length - 1 ? '0.08em' : '0.02em',
            marginTop: idx > 0 ? '-0.02em' : 0,
          }}
        >
          <StudioRichTextSpan text={item.line} style={layer.style} />
        </span>
      ))}
    </div>
  );
}

// ─── Procedural Offline Texture Overlay ──────────────────────────────────────

function StudioTextureLayer({
  textureId,
  opacity,
}: {
  textureId?: StudioTextureId;
  opacity?: number;
}) {
  if (!textureId || textureId === 'none') return null;
  const alpha = Math.max(0, Math.min(1, opacity ?? 0.22));
  if (alpha <= 0) return null;

  let style: CSSProperties = { opacity: alpha };
  switch (textureId) {
    case 'film-grain':
    case 'analog-noise': {
      const grainUrl = getFilmGrainTileDataUrl();
      if (grainUrl) {
        style = {
          opacity: Math.min(0.16, alpha * 0.45),
          backgroundImage: `url("${grainUrl}")`,
          backgroundRepeat: 'repeat',
          backgroundSize: '128px 128px',
          mixBlendMode: textureId === 'film-grain' ? 'soft-light' : 'overlay',
        };
      } else {
        const freq = textureId === 'film-grain' ? '0.85' : '1.4';
        const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='128' height='128'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.7'/></svg>`;
        style = {
          opacity: Math.min(0.12, alpha * 0.35),
          backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
          mixBlendMode: 'overlay',
        };
      }
      break;
    }
    case 'editorial-paper': {
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='p'><feTurbulence type='fractalNoise' baseFrequency='0.55' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23p)' opacity='0.45'/></svg>`;
      style = {
        ...style,
        backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
        mixBlendMode: 'multiply',
      };
      break;
    }
    case 'linen':
      style = {
        ...style,
        backgroundImage:
          'repeating-linear-gradient(0deg, rgba(255,255,255,0.16) 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, rgba(0,0,0,0.14) 0 1px, transparent 1px 4px)',
        mixBlendMode: 'soft-light',
      };
      break;
    case 'concrete': {
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='c'><feTurbulence type='turbulence' baseFrequency='0.14' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23c)' opacity='0.55'/></svg>`;
      style = {
        ...style,
        backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
        mixBlendMode: 'overlay',
      };
      break;
    }
    case 'led-scanline':
      style = {
        ...style,
        backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.5) 0 1px, transparent 1px 3px)',
      };
      break;
    case 'dot-mesh':
      style = {
        ...style,
        backgroundImage: 'radial-gradient(rgba(255,255,255,0.35) 1px, transparent 1px)',
        backgroundSize: '6px 6px',
        mixBlendMode: 'overlay',
      };
      break;
    case 'brushed-metal':
      style = {
        ...style,
        backgroundImage:
          'repeating-linear-gradient(90deg, rgba(255,255,255,0.12) 0 1px, transparent 1px 3px, rgba(0,0,0,0.1) 3px 5px)',
        mixBlendMode: 'overlay',
      };
      break;
    case 'canvas-weave':
      style = {
        ...style,
        backgroundImage:
          'repeating-linear-gradient(45deg, rgba(255,255,255,0.12) 0 1px, transparent 1px 5px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.12) 0 1px, transparent 1px 5px)',
        mixBlendMode: 'soft-light',
      };
      break;
  }

  return <div className="pointer-events-none absolute inset-0" style={style} />;
}

// ─── Procedural Offline Animated Atmosphere Overlays ─────────────────────────

const PARTICLE_SEEDS = [
  { x: 6, y: 18, s: 4, d: 0, dur: 9 },
  { x: 14, y: 74, s: 6, d: 1.4, dur: 12 },
  { x: 22, y: 42, s: 3, d: 2.2, dur: 8.5 },
  { x: 31, y: 86, s: 5, d: 0.7, dur: 11 },
  { x: 38, y: 26, s: 7, d: 3.1, dur: 13 },
  { x: 46, y: 62, s: 4, d: 1.8, dur: 10 },
  { x: 54, y: 14, s: 5, d: 2.6, dur: 9.5 },
  { x: 63, y: 78, s: 6, d: 0.4, dur: 11.5 },
  { x: 71, y: 38, s: 3, d: 3.6, dur: 8.8 },
  { x: 79, y: 88, s: 5, d: 1.2, dur: 12.5 },
  { x: 86, y: 24, s: 4, d: 2.8, dur: 10.2 },
  { x: 93, y: 58, s: 6, d: 0.9, dur: 11.2 },
  { x: 19, y: 52, s: 5, d: 4.1, dur: 10.6 },
  { x: 67, y: 48, s: 4, d: 2.1, dur: 9.8 },
  { x: 49, y: 82, s: 6, d: 3.3, dur: 12.2 },
  { x: 82, y: 70, s: 3, d: 1.5, dur: 9.2 },
];

function StudioAtmosphereOverlay({
  effect,
  color,
  intensity,
  motionSpeed,
  disableAnimations,
}: {
  effect?: StudioOverlayEffectId;
  color?: string;
  intensity?: number;
  motionSpeed: number;
  disableAnimations: boolean;
}) {
  if (!effect || effect === 'none') return null;
  const opacity = Math.max(0, Math.min(1, intensity ?? 0.65));
  if (opacity <= 0) return null;
  const col = color || '#ffffff';
  const speedFactor = 1 / Math.max(0.25, motionSpeed || 1);

  if (effect === 'gold-dust' || effect === 'embers') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ opacity }}>
        {PARTICLE_SEEDS.map((p, idx) => (
          <span
            key={idx}
            className="studio-respect-reduced absolute rounded-full"
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              width: `${p.s * (effect === 'embers' ? 1.1 : 1)}px`,
              height: `${p.s * (effect === 'embers' ? 1.1 : 1)}px`,
              backgroundColor: col,
              boxShadow: `0 0 ${p.s * 3}px ${col}`,
              animation: !disableAnimations
                ? `studio-particle-rise ${(p.dur * speedFactor).toFixed(1)}s linear ${p.d}s infinite`
                : undefined,
            }}
          />
        ))}
      </div>
    );
  }

  if (effect === 'snow-petals') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ opacity }}>
        {PARTICLE_SEEDS.map((p, idx) => (
          <span
            key={idx}
            className="studio-respect-reduced absolute rounded-full"
            style={{
              left: `${p.x}%`,
              top: `${(p.y * 0.6) % 80}%`,
              width: `${p.s + 2}px`,
              height: `${p.s + 2}px`,
              backgroundColor: col,
              filter: 'blur(0.6px)',
              animation: !disableAnimations
                ? `studio-particle-fall ${(p.dur * 1.1 * speedFactor).toFixed(1)}s linear ${p.d}s infinite`
                : undefined,
            }}
          />
        ))}
      </div>
    );
  }

  if (effect === 'twinkling-stars') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ opacity }}>
        {PARTICLE_SEEDS.map((p, idx) => (
          <span
            key={idx}
            className="studio-respect-reduced absolute rounded-full"
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              width: `${Math.max(2, p.s * 0.7)}px`,
              height: `${Math.max(2, p.s * 0.7)}px`,
              backgroundColor: col,
              boxShadow: `0 0 ${p.s * 2.5}px ${col}`,
              animation: !disableAnimations
                ? `studio-twinkle ${((2.4 + (idx % 4) * 0.9) * speedFactor).toFixed(1)}s ease-in-out ${p.d * 0.5}s infinite`
                : undefined,
            }}
          />
        ))}
      </div>
    );
  }

  if (effect === 'bokeh-soft' || effect === 'floating-orbs') {
    const orbs = PARTICLE_SEEDS.slice(0, 9);
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ opacity }}>
        {orbs.map((p, idx) => {
          const size = effect === 'bokeh-soft' ? 40 + (idx % 4) * 28 : 54 + (idx % 3) * 34;
          return (
            <span
              key={idx}
              className="studio-respect-reduced absolute rounded-full"
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                width: `${size}px`,
                height: `${size}px`,
                background: `radial-gradient(circle, ${hexToRgba(col, 0.55)} 0%, ${hexToRgba(col, 0)} 72%)`,
                filter: effect === 'bokeh-soft' ? 'blur(4px)' : 'blur(12px)',
                animation: !disableAnimations
                  ? `studio-loop-float-wide ${((8 + idx * 1.1) * speedFactor).toFixed(1)}s ease-in-out ${p.d}s infinite`
                  : undefined,
              }}
            />
          );
        })}
      </div>
    );
  }

  if (effect === 'top-rays') {
    return (
      <div
        className="studio-respect-reduced pointer-events-none absolute -top-[15%] left-[-10%] h-[115%] w-[120%]"
        style={{
          opacity: opacity * 0.75,
          background: `conic-gradient(from 160deg at 50% 0%, transparent 0deg, ${hexToRgba(col, 0.35)} 14deg, transparent 28deg, ${hexToRgba(col, 0.28)} 40deg, transparent 56deg, ${hexToRgba(col, 0.32)} 68deg, transparent 90deg)`,
          filter: 'blur(14px)',
          mixBlendMode: 'screen',
          animation: !disableAnimations ? `studio-ray-sway ${(14 * speedFactor).toFixed(1)}s ease-in-out infinite` : undefined,
        }}
      />
    );
  }

  if (effect === 'side-beam') {
    return (
      <div
        className="studio-respect-reduced pointer-events-none absolute inset-0"
        style={{
          opacity: opacity * 0.8,
          background: `linear-gradient(125deg, ${hexToRgba(col, 0.42)} 0%, ${hexToRgba(col, 0.14)} 28%, transparent 58%)`,
          mixBlendMode: 'screen',
        }}
      />
    );
  }

  if (effect === 'center-halo') {
    return (
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          opacity,
          background: `radial-gradient(circle at 50% 50%, ${hexToRgba(col, 0.44)} 0%, ${hexToRgba(col, 0.12)} 38%, transparent 72%)`,
          mixBlendMode: 'screen',
        }}
      />
    );
  }

  if (effect === 'bottom-stage-glow') {
    return (
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          opacity,
          background: `radial-gradient(ellipse 85% 45% at 50% 105%, ${hexToRgba(col, 0.6)} 0%, transparent 75%)`,
          mixBlendMode: 'screen',
        }}
      />
    );
  }

  if (effect === 'aurora-veil') {
    return (
      <div
        className="studio-respect-reduced pointer-events-none absolute -inset-x-[15%] top-[8%] h-[58%]"
        style={{
          opacity: opacity * 0.78,
          background: `linear-gradient(90deg, transparent 0%, ${hexToRgba(col, 0.42)} 32%, ${hexToRgba('#38bdf8', 0.32)} 62%, transparent 100%)`,
          filter: 'blur(36px)',
          mixBlendMode: 'screen',
          animation: !disableAnimations ? `studio-aurora-drift ${(16 * speedFactor).toFixed(1)}s ease-in-out infinite` : undefined,
        }}
      />
    );
  }

  if (effect === 'lens-flares') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ opacity, mixBlendMode: 'screen' }}>
        <div
          className="absolute -left-[8%] top-[18%] h-[2px] w-[116%]"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${hexToRgba(col, 0.8)} 50%, transparent 100%)`,
            boxShadow: `0 0 26px 8px ${hexToRgba(col, 0.45)}`,
          }}
        />
        <div
          className="absolute right-[8%] top-[10%] h-[32%] w-[32%] rounded-full"
          style={{
            background: `radial-gradient(circle, ${hexToRgba(col, 0.52)} 0%, transparent 70%)`,
            filter: 'blur(18px)',
          }}
        />
      </div>
    );
  }

  if (effect === 'prism-leak') {
    return (
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          opacity: opacity * 0.82,
          background: `radial-gradient(circle at 8% 12%, ${hexToRgba(col, 0.5)} 0%, transparent 45%), radial-gradient(circle at 92% 88%, rgba(251,191,36,0.42) 0%, transparent 48%)`,
          mixBlendMode: 'screen',
        }}
      />
    );
  }

  if (effect === 'sacred-glory') {
    return (
      <div
        className="studio-respect-reduced pointer-events-none absolute inset-[-20%]"
        style={{
          opacity: opacity * 0.65,
          background: `repeating-conic-gradient(from 0deg at 50% 50%, ${hexToRgba(col, 0.24)} 0deg 8deg, transparent 8deg 22deg)`,
          maskImage: 'radial-gradient(circle at 50% 50%, black 0%, transparent 64%)',
          WebkitMaskImage: 'radial-gradient(circle at 50% 50%, black 0%, transparent 64%)',
          mixBlendMode: 'screen',
          animation: !disableAnimations ? `studio-loop-spin-slow ${(54 * speedFactor).toFixed(1)}s linear infinite` : undefined,
        }}
      />
    );
  }

  if (effect === 'spotlight-duo') {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ opacity: opacity * 0.78, mixBlendMode: 'screen' }}>
        <div
          className="studio-respect-reduced absolute -top-[10%] left-[8%] h-[110%] w-[45%] origin-top"
          style={{
            background: `linear-gradient(180deg, ${hexToRgba(col, 0.45)} 0%, transparent 80%)`,
            clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
            filter: 'blur(16px)',
            animation: !disableAnimations ? `studio-ray-sway ${(11 * speedFactor).toFixed(1)}s ease-in-out infinite` : undefined,
          }}
        />
        <div
          className="studio-respect-reduced absolute -top-[10%] right-[8%] h-[110%] w-[45%] origin-top"
          style={{
            background: `linear-gradient(180deg, ${hexToRgba('#ec4899', 0.36)} 0%, transparent 80%)`,
            clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
            filter: 'blur(16px)',
            animation: !disableAnimations ? `studio-ray-sway ${(13 * speedFactor).toFixed(1)}s ease-in-out reverse infinite` : undefined,
          }}
        />
      </div>
    );
  }

  return null;
}

// ─── Vector Graphic Layer (128+ Crisp 4K SVGs) ───────────────────────────────

function sanitizeSvgColor(value: string | undefined, fallback: string): string {
  const clean = String(value ?? '').trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(clean)) return clean;
  if (/^(?:rgb|rgba|hsl|hsla)\([0-9.,%\s/+-]+\)$/i.test(clean)) return clean;
  if (/^[a-zA-Z]{3,24}$/.test(clean)) return clean;
  return fallback;
}

function StudioGraphicLayer({ layer }: { layer: StudioLayer }) {
  const item = getStudioGraphicById(layer.graphicId);
  const graphicUid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const gradId = `sg-${graphicUid}`;

  const fillMode = layer.style.graphicFillMode ?? 'solid';
  const primaryColor = sanitizeSvgColor(layer.style.color, '#fbbf24');
  const rawGrad = layer.style.graphicGradient;
  const g1 = sanitizeSvgColor(rawGrad?.[0], primaryColor);
  const g2 = sanitizeSvgColor(rawGrad?.[1], '#ffffff');
  const safeStrokeWidth = Math.max(
    0.5,
    Math.min(24, Number.isFinite(layer.style.graphicStrokeWidth) ? Number(layer.style.graphicStrokeWidth) : 3)
  );
  const itemSvg = item?.svg ?? '';

  const svgMarkup = useMemo(() => {
    if (!itemSvg) return '';
    if (fillMode === 'gradient') {
      return itemSvg.replace(/currentColor/g, `url(#${gradId})`);
    }
    if (fillMode === 'outline') {
      return itemSvg
        .replace(/fill="currentColor"/g, `fill="none" stroke="${primaryColor}" stroke-width="${safeStrokeWidth}"`)
        .replace(/stroke="currentColor"/g, `stroke="${primaryColor}"`);
    }
    return itemSvg.replace(/currentColor/g, primaryColor);
  }, [itemSvg, fillMode, gradId, primaryColor, safeStrokeWidth]);

  if (!item) return null;

  const glow = layer.style.textGlowSize && layer.style.textGlowSize > 0
    ? `drop-shadow(0 0 ${layer.style.textGlowSize}px ${sanitizeSvgColor(layer.style.textGlowColor, primaryColor)})`
    : layer.style.boxShadow
      ? 'drop-shadow(0 10px 24px rgba(0,0,0,0.45))'
      : undefined;

  return (
    <svg
      viewBox={item.viewBox}
      preserveAspectRatio={item.category === 'molduras' || item.category === 'divisores' ? 'none' : 'xMidYMid meet'}
      className="h-full w-full overflow-visible"
      style={{ filter: glow }}
    >
      {fillMode === 'gradient' && (
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={g1} />
            <stop offset="100%" stopColor={g2} />
          </linearGradient>
        </defs>
      )}
      <g dangerouslySetInnerHTML={{ __html: svgMarkup }} />
    </svg>
  );
}

// ─── Native Optical Flare / Smoke / Embers Layer ─────────────────────────────

function StudioEffectLayer({ layer }: { layer: StudioLayer }) {
  const variant = layer.style.fxVariant ?? 'flare-gold';
  const meta = STUDIO_FX_VARIANT_META[variant];
  const color = layer.style.fxColor ?? layer.style.color ?? meta.defaultColor;
  const intensity = Math.max(0.2, Math.min(1.5, layer.style.fxIntensity ?? 1));

  // ── Draped Gold Silk Corner Ribbons ────────────────────────────────────────
  if (variant === 'silk-gold-corners') {
    const silkUrl = getGoldSilkCornersDataUrl(color);
    return (
      <div
        className="pointer-events-none relative h-full w-full overflow-hidden"
        style={{ opacity: Math.min(1, intensity) }}
      >
        {silkUrl && (
          <img
            src={silkUrl}
            alt=""
            draggable={false}
            className="h-full w-full select-none object-fill"
          />
        )}
      </div>
    );
  }

  // ── Smoke (organic fBm multi-color, 10 variants) ──────────────────────────
  if (meta.category === 'smoke') {
    const isBlackSmoke = variant === 'smoke-black';
    const isWisps = variant === 'smoke-wisps';
    const smokeUrlA = getOrganicSmokeDataUrl(color, 101);
    const smokeUrlB = getOrganicSmokeDataUrl(color, 211);
    return (
      <div
        className="pointer-events-none relative h-full w-full overflow-visible"
        style={{ opacity: Math.min(1, (isBlackSmoke ? 0.96 : 0.94) * intensity) }}
      >
        {smokeUrlA && smokeUrlB ? (
          <>
            <div
              className="absolute inset-x-[-14%] bottom-[-10%] h-[96%]"
              style={{
                backgroundImage: `url("${smokeUrlA}")`,
                backgroundRepeat: 'no-repeat',
                backgroundSize: '112% 108%',
                backgroundPosition: '28% 82%',
                opacity: isWisps ? 0.64 : isBlackSmoke ? 0.9 : 0.88,
              }}
            />
            <div
              className="absolute inset-x-[-12%] bottom-[-8%] h-[92%]"
              style={{
                backgroundImage: `url("${smokeUrlB}")`,
                backgroundRepeat: 'no-repeat',
                backgroundSize: '106% 104%',
                backgroundPosition: '74% 86%',
                opacity: isWisps ? 0.58 : isBlackSmoke ? 0.84 : 0.82,
                transform: 'scaleX(-1)',
              }}
            />
          </>
        ) : (
          <div
            className="absolute inset-x-[-10%] bottom-[-8%] h-[78%] rounded-full"
            style={{
              background: `radial-gradient(ellipse 58% 48% at 32% 68%, ${hexToRgba(color, isBlackSmoke ? 0.72 : 0.56)} 0%, transparent 72%), radial-gradient(ellipse 54% 46% at 68% 72%, ${hexToRgba(color, isBlackSmoke ? 0.64 : 0.5)} 0%, transparent 74%)`,
              filter: 'blur(22px)',
            }}
          />
        )}
      </div>
    );
  }

  // ── Particles (embers, stars, bokeh) ──────────────────────────────────────
  if (variant === 'embers-front' || variant === 'stars-front') {
    const isStars = variant === 'stars-front';
    return (
      <div className="pointer-events-none relative h-full w-full overflow-hidden" style={{ opacity: Math.min(1, intensity) }}>
        {CINEMA_MICRO_DOTS.map((p, idx) => (
          <span
            key={`m-${idx}`}
            className="absolute rounded-full"
            style={{
              left: `${p.x * 100}%`,
              top: `${p.y * 100}%`,
              width: `${p.size}px`,
              height: `${p.size}px`,
              backgroundColor: isStars ? '#e0f7ff' : '#ffd599',
              opacity: p.alpha * 0.72,
            }}
          />
        ))}
        {CINEMA_SPARKS.map((s, idx) => (
          <span
            key={`s-${idx}`}
            className="absolute rounded-full"
            style={{
              left: `${s.x * 100}%`,
              top: `${s.y * 100}%`,
              width: `${s.w}px`,
              height: `${isStars ? s.w * 0.8 : s.h}px`,
              transform: `translate(-50%, -50%) rotate(${s.rot}deg)`,
              background: isStars
                ? `radial-gradient(circle, #ffffff 0%, ${color} 60%, transparent 100%)`
                : `radial-gradient(ellipse, #fff8d6 0%, ${color} 52%, transparent 100%)`,
              opacity: Math.min(1, s.alpha),
              boxShadow: `0 0 ${Math.round(s.blur * 2.2)}px ${color}, 0 0 ${Math.round(s.blur * 5.2)}px ${hexToRgba(color, 0.7)}`,
            }}
          />
        ))}
        {!isStars &&
          CINEMA_EDGE_FLARES.map((f, idx) => (
            <span
              key={`f-${idx}`}
              className="absolute rounded-full"
              style={{
                left: `${f.x * 100}%`,
                top: `${f.y * 100}%`,
                width: `${f.rPct}%`,
                height: `${f.rPct}%`,
                transform: 'translate(-50%, -50%)',
                background: `radial-gradient(circle, rgba(255,226,170,${f.alpha}) 0%, ${hexToRgba(color, f.alpha * 0.72)} 34%, transparent 72%)`,
                filter: 'blur(26px)',
              }}
            />
          ))}
      </div>
    );
  }

  if (variant === 'bokeh-gold' || variant === 'bokeh-cyan' || variant === 'bokeh-rose') {
    const coreRgb =
      variant === 'bokeh-cyan'
        ? '224,247,255'
        : variant === 'bokeh-rose'
          ? '255,228,240'
          : '255,248,220';
    const orbs = [
      { x: 10, y: 14, r: 42, a: 0.22 },
      { x: 88, y: 12, r: 54, a: 0.20 },
      { x: 6, y: 44, r: 28, a: 0.30 },
      { x: 93, y: 42, r: 36, a: 0.26 },
      { x: 14, y: 74, r: 58, a: 0.24 },
      { x: 86, y: 78, r: 46, a: 0.22 },
      { x: 22, y: 26, r: 16, a: 0.44 },
      { x: 79, y: 24, r: 14, a: 0.42 },
      { x: 8, y: 88, r: 22, a: 0.36 },
      { x: 91, y: 89, r: 24, a: 0.34 },
      { x: 30, y: 82, r: 12, a: 0.40 },
      { x: 72, y: 86, r: 15, a: 0.38 },
      { x: 18, y: 58, r: 10, a: 0.48 },
      { x: 83, y: 59, r: 12, a: 0.46 },
    ];
    return (
      <div className="pointer-events-none relative h-full w-full overflow-hidden" style={{ opacity: Math.min(1, intensity) }}>
        {orbs.map((orb, idx) => (
          <span
            key={idx}
            className="absolute rounded-full"
            style={{
              left: `${orb.x}%`,
              top: `${orb.y}%`,
              width: `${orb.r}px`,
              height: `${orb.r}px`,
              transform: 'translate(-50%, -50%)',
              background: `radial-gradient(circle, rgba(${coreRgb},${Math.min(1, orb.a * 1.4)}) 0%, ${hexToRgba(color, orb.a)} 48%, transparent 76%)`,
              filter: `blur(${orb.r > 30 ? 8 : 3}px)`,
            }}
          />
        ))}
      </div>
    );
  }

  // ── Shadows & Colored Vignettes (10 variants) ─────────────────────────────
  if (meta.category === 'shadow') {
    let background = `linear-gradient(to bottom, transparent 0%, ${hexToRgba(color, 0.26)} 28%, ${hexToRgba(color, 0.72)} 62%, ${hexToRgba(color, 0.96)} 86%, ${color} 100%)`;
    if (variant === 'top-vignette') {
      background = `linear-gradient(to top, transparent 0%, ${hexToRgba(color, 0.26)} 28%, ${hexToRgba(color, 0.72)} 62%, ${hexToRgba(color, 0.96)} 86%, ${color} 100%)`;
    } else if (variant === 'side-shadow-left') {
      background = `linear-gradient(to left, transparent 0%, ${hexToRgba(color, 0.28)} 30%, ${hexToRgba(color, 0.74)} 64%, ${hexToRgba(color, 0.96)} 88%, ${color} 100%)`;
    } else if (variant === 'side-shadow-right') {
      background = `linear-gradient(to right, transparent 0%, ${hexToRgba(color, 0.28)} 30%, ${hexToRgba(color, 0.74)} 64%, ${hexToRgba(color, 0.96)} 88%, ${color} 100%)`;
    } else if (variant === 'radial-shadow') {
      background = `radial-gradient(ellipse 72% 72% at 50% 48%, transparent 32%, ${hexToRgba(color, 0.44)} 68%, ${hexToRgba(color, 0.9)} 92%, ${color} 100%)`;
    }
    return (
      <div
        className="pointer-events-none h-full w-full"
        style={{ opacity: Math.min(1, intensity), background }}
      />
    );
  }

  // ── Flares & Light Beams (19 variants) ────────────────────────────────────
  if (variant === 'radial-glow') {
    return (
      <div
        className="pointer-events-none h-full w-full"
        style={{
          opacity: Math.min(1, intensity),
          background: `radial-gradient(ellipse 68% 62% at 50% 48%, rgba(255,238,200,0.44) 0%, ${hexToRgba(color, 0.82)} 28%, ${hexToRgba(color, 0.34)} 58%, transparent 82%)`,
          filter: 'blur(34px)',
        }}
      />
    );
  }

  if (variant === 'corner-flare') {
    return (
      <div
        className="pointer-events-none h-full w-full"
        style={{
          opacity: Math.min(1, intensity),
          background: `radial-gradient(circle at 50% 50%, rgba(255,244,216,0.72) 0%, ${hexToRgba(color, 0.82)} 26%, ${hexToRgba(color, 0.28)} 56%, transparent 78%)`,
          filter: 'blur(32px)',
        }}
      />
    );
  }

  if (variant === 'flare-uplight') {
    return (
      <div
        className="pointer-events-none h-full w-full"
        style={{
          opacity: Math.min(1, intensity),
          background: `radial-gradient(ellipse 75% 78% at 50% 100%, rgba(255,248,225,0.72) 0%, ${hexToRgba(color, 0.72)} 34%, ${hexToRgba(color, 0.22)} 68%, transparent 94%)`,
          filter: 'blur(18px)',
        }}
      />
    );
  }

  if (variant === 'flare-pillar') {
    return (
      <div className="pointer-events-none relative flex h-full w-full justify-center" style={{ opacity: Math.min(1, intensity) }}>
        <div
          className="h-full w-full"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${hexToRgba(color, 0.18)} 24%, ${hexToRgba(color, 0.62)} 44%, rgba(255,255,255,0.88) 50%, ${hexToRgba(color, 0.62)} 56%, ${hexToRgba(color, 0.18)} 76%, transparent 100%)`,
            filter: 'blur(10px)',
          }}
        />
        <div
          className="absolute inset-y-0 w-[18%]"
          style={{
            background: `linear-gradient(180deg, rgba(255,255,255,0.92) 0%, ${hexToRgba(color, 0.52)} 62%, transparent 100%)`,
            filter: 'blur(4px)',
          }}
        />
      </div>
    );
  }

  if (variant === 'flare-sunburst') {
    return (
      <div
        className="pointer-events-none relative h-full w-full overflow-hidden"
        style={{ opacity: Math.min(1, 0.88 * intensity) }}
      >
        <div
          className="absolute inset-[-35%]"
          style={{
            background: `repeating-conic-gradient(from -12deg at 50% 8%, ${hexToRgba(color, 0.44)} 0deg 6deg, transparent 6deg 22deg)`,
            WebkitMaskImage: 'radial-gradient(ellipse 68% 72% at 50% 10%, black 0%, rgba(0,0,0,0.45) 52%, transparent 86%)',
            maskImage: 'radial-gradient(ellipse 68% 72% at 50% 10%, black 0%, rgba(0,0,0,0.45) 52%, transparent 86%)',
            filter: 'blur(7px)',
          }}
        />
        <div
          className="absolute left-1/2 top-0 h-[42%] w-[52%] -translate-x-1/2 -translate-y-1/3 rounded-full"
          style={{
            background: `radial-gradient(circle, rgba(255,255,255,0.92) 0%, ${hexToRgba(color, 0.65)} 34%, transparent 74%)`,
            filter: 'blur(14px)',
          }}
        />
      </div>
    );
  }

  if (variant === 'flare-duo-stage') {
    return (
      <div className="pointer-events-none relative h-full w-full overflow-hidden" style={{ opacity: Math.min(1, 0.9 * intensity) }}>
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(150deg, rgba(255,255,255,0.68) 0%, ${hexToRgba(color, 0.56)} 28%, transparent 78%)`,
            clipPath: 'polygon(0% 0%, 24% 0%, 88% 100%, 34% 100%)',
            filter: 'blur(14px)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(210deg, rgba(255,244,214,0.68) 0%, ${hexToRgba('#f59e0b', 0.52)} 28%, transparent 78%)`,
            clipPath: 'polygon(76% 0%, 100% 0%, 66% 100%, 12% 100%)',
            filter: 'blur(14px)',
          }}
        />
      </div>
    );
  }

  if (variant === 'flare-prism') {
    return (
      <div className="pointer-events-none relative h-full w-full overflow-hidden" style={{ opacity: Math.min(1, 0.92 * intensity) }}>
        <div
          className="absolute left-[-12%] top-[-10%] h-[78%] w-[64%] rounded-full"
          style={{
            background: `radial-gradient(ellipse, ${hexToRgba(color, 0.68)} 0%, ${hexToRgba('#f97316', 0.34)} 42%, transparent 76%)`,
            filter: 'blur(34px)',
          }}
        />
        <div
          className="absolute bottom-[-12%] right-[-10%] h-[74%] w-[62%] rounded-full"
          style={{
            background: `radial-gradient(ellipse, ${hexToRgba('#38bdf8', 0.62)} 0%, ${hexToRgba('#8b5cf6', 0.32)} 46%, transparent 78%)`,
            filter: 'blur(36px)',
          }}
        />
        <div
          className="absolute left-[18%] top-[24%] h-[46%] w-[52%] rounded-full"
          style={{
            background: `radial-gradient(ellipse, rgba(255,240,200,0.42) 0%, ${hexToRgba('#fbbf24', 0.2)} 48%, transparent 76%)`,
            filter: 'blur(26px)',
          }}
        />
      </div>
    );
  }

  if (variant === 'flare-ring-halo') {
    return (
      <div className="pointer-events-none relative flex h-full w-full items-center justify-center" style={{ opacity: Math.min(1, intensity) }}>
        <div
          className="absolute h-[84%] w-[84%] rounded-full"
          style={{
            border: `3px solid ${hexToRgba(color, 0.55)}`,
            boxShadow: `0 0 28px ${hexToRgba(color, 0.62)}, inset 0 0 24px ${hexToRgba(color, 0.36)}`,
            filter: 'blur(2.5px)',
          }}
        />
        <div
          className="absolute h-[58%] w-[58%] rounded-full"
          style={{
            border: `1.5px solid ${hexToRgba('#ffffff', 0.45)}`,
            boxShadow: `0 0 18px ${hexToRgba('#38bdf8', 0.34)}`,
            filter: 'blur(1.5px)',
          }}
        />
        <div
          className="h-[34%] w-[34%] rounded-full"
          style={{
            background: `radial-gradient(circle, rgba(255,255,255,0.92) 0%, ${hexToRgba(color, 0.68)} 35%, transparent 75%)`,
            filter: 'blur(6px)',
          }}
        />
      </div>
    );
  }

  if (variant === 'flare-starburst') {
    return (
      <div className="pointer-events-none relative flex h-full w-full items-center justify-center" style={{ opacity: Math.min(1, intensity) }}>
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background: `radial-gradient(circle, rgba(255,255,255,0.98) 0%, ${hexToRgba(color, 0.78)} 18%, ${hexToRgba(color, 0.24)} 48%, transparent 74%)`,
          }}
        />
        {[0, 45, 90, 135].map((deg) => (
          <div
            key={deg}
            className="absolute rounded-full"
            style={{
              height: deg % 90 === 0 ? '4%' : '2.6%',
              width: deg % 90 === 0 ? '98%' : '76%',
              transform: `rotate(${deg}deg)`,
              background: `linear-gradient(90deg, transparent 0%, ${hexToRgba(color, 0.7)} 26%, #ffffff 50%, ${hexToRgba(color, 0.7)} 74%, transparent 100%)`,
              filter: 'blur(1.2px)',
              opacity: deg % 90 === 0 ? 0.92 : 0.72,
            }}
          />
        ))}
      </div>
    );
  }

  if (variant === 'diagonal-spotlight') {
    return (
      <div className="pointer-events-none relative h-full w-full" style={{ opacity: Math.min(1, 0.96 * intensity) }}>
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, rgba(255,255,255,0.68) 0%, ${hexToRgba(color, 0.50)} 30%, ${hexToRgba(color, 0.16)} 68%, transparent 98%)`,
            clipPath: 'polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)',
            filter: 'blur(12px)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, rgba(255,255,255,0.92) 0%, ${hexToRgba(color, 0.76)} 24%, ${hexToRgba(color, 0.22)} 62%, transparent 92%)`,
            clipPath: 'polygon(46% 0%, 54% 0%, 74% 100%, 26% 100%)',
            filter: 'blur(4px)',
          }}
        />
      </div>
    );
  }

  if (variant === 'spotlight-cone') {
    return (
      <div
        className="pointer-events-none h-full w-full"
        style={{
          opacity: Math.min(1, 0.82 * intensity),
          background: `linear-gradient(175deg, ${hexToRgba(color, 0.65)} 0%, ${hexToRgba(color, 0.22)} 48%, transparent 94%)`,
          clipPath: 'polygon(36% 0%, 64% 0%, 100% 100%, 0% 100%)',
          filter: 'blur(12px)',
        }}
      />
    );
  }

  if (variant === 'flare-anamorphic' || variant === 'flare-anamorphic-gold') {
    return (
      <div className="pointer-events-none relative flex h-full w-full items-center justify-center">
        <div
          className="h-[10%] w-full rounded-full"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${hexToRgba(color, 0.72)} 35%, #ffffff 50%, ${hexToRgba(color, 0.72)} 65%, transparent 100%)`,
            filter: 'blur(3px)',
            opacity: Math.min(1, 0.9 * intensity),
          }}
        />
        <div
          className="absolute h-[58%] w-[36%] rounded-full"
          style={{
            background: `radial-gradient(circle, #ffffff 0%, ${hexToRgba(color, 0.75)} 28%, transparent 72%)`,
            filter: 'blur(6px)',
            opacity: Math.min(1, intensity),
          }}
        />
      </div>
    );
  }

  // flare-gold | flare-cyan | flare-fire | flare-ruby | flare-violet | flare-emerald
  return (
    <div className="pointer-events-none relative flex h-full w-full items-center justify-center" style={{ opacity: Math.min(1, intensity) }}>
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: `radial-gradient(circle, rgba(255,255,255,0.95) 0%, ${hexToRgba(color, 0.72)} 22%, ${hexToRgba(color, 0.22)} 50%, transparent 74%)`,
        }}
      />
      <div
        className="absolute h-[6%] w-[92%] rounded-full"
        style={{
          background: `linear-gradient(90deg, transparent 0%, #ffffff 50%, transparent 100%)`,
          filter: 'blur(1.5px)',
          opacity: 0.85,
        }}
      />
      <div
        className="absolute h-[86%] w-[5%] rounded-full"
        style={{
          background: `linear-gradient(180deg, transparent 0%, #ffffff 50%, transparent 100%)`,
          filter: 'blur(1.5px)',
          opacity: 0.75,
        }}
      />
    </div>
  );
}

// ─── Media, Logo, PIX, Instagram, Countdown Layers ───────────────────────────

function StudioMediaLayer({ layer, isPreview }: { layer: StudioLayer; isPreview?: boolean }) {
  const media = useCustomMediaUrl(layer.mediaId ?? null);
  const layerAsset = getStudioAssetById(layer.mediaId);
  const useCutout = Boolean(layer.imageAutoCutout && media.url && media.kind !== 'video');
  const cutoutKey = useCutout && media.url
    ? buildCutoutCacheKey(media.url, {
        mode: layer.imageCutoutMode ?? 'auto-edge',
        tolerance: layer.imageCutoutTolerance ?? 28,
        softness: layer.imageCutoutSoftness ?? 2,
        color: layer.imageCutoutColor,
        maxDim: 760,
      })
    : '';
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(() =>
    cutoutKey ? getCachedCutoutDataUrl(cutoutKey) : null
  );

  useEffect(() => {
    if (!useCutout || !media.url || !cutoutKey) {
      setCutoutUrl(null);
      return;
    }
    const cached = getCachedCutoutDataUrl(cutoutKey);
    if (cached) {
      setCutoutUrl(cached);
      return;
    }
    let cancelled = false;
    void requestCutoutDataUrl(media.url, {
      mode: layer.imageCutoutMode ?? 'auto-edge',
      tolerance: layer.imageCutoutTolerance ?? 28,
      softness: layer.imageCutoutSoftness ?? 2,
      color: layer.imageCutoutColor,
      maxDim: 760,
    })
      .then((res) => {
        if (!cancelled) setCutoutUrl(res);
      })
      .catch(() => {
        if (!cancelled) setCutoutUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [
    useCutout,
    media.url,
    cutoutKey,
    layer.imageCutoutMode,
    layer.imageCutoutTolerance,
    layer.imageCutoutSoftness,
    layer.imageCutoutColor,
  ]);

  const fit = layer.style.mediaFit ?? 'cover';
  const mask = layer.style.clipMask || layer.imageMask || 'none';
  const maskCss = getImageMaskClipCss(mask, {
    start: layer.imageFadeStart,
    softness: layer.imageFadeSoftness,
  });
  const legacyRadius = layer.style.borderRadius
    ? `${(layer.style.borderRadius / 10).toFixed(2)}cqw`
    : undefined;
  const scale = Math.max(1, Math.min(2.5, layer.imageScale ?? 1));
  const posX = Math.max(0, Math.min(100, layer.imagePosX ?? 50));
  const posY = Math.max(0, Math.min(100, layer.imagePosY ?? 50));
  const borderW = layer.style.borderWidth ?? 0;
  const borderStyle = layer.style.borderStyle ?? 'solid';
  const padCqw = Math.max(0, Math.min(8, layer.style.imagePaddingCqw ?? 0));
  const tint = resolveImageTint(layer);
  const rawBaseUrl = useCutout && cutoutUrl ? cutoutUrl : media.url;
  const polishOpts = {
    sharpen: layer.imageSharpen ?? 0,
    denoise: layer.imageDenoise ?? 0,
    grain: layer.imageGrain ?? 0,
    grainSize: layer.imageGrainSize ?? 'fine',
    grainMono: layer.imageGrainMono !== false,
  };
  const needsPixelPolish =
    Boolean(rawBaseUrl && layer.kind !== 'video' && media.kind !== 'video' && hasPixelPolish(polishOpts));
  const polishKey =
    needsPixelPolish && rawBaseUrl
      ? buildImagePolishCacheKey(rawBaseUrl, polishOpts, 960)
      : '';
  const [enhancedUrl, setEnhancedUrl] = useState<string | null>(() =>
    polishKey ? getCachedEnhancedDataUrl(polishKey) : null
  );

  useEffect(() => {
    if (!needsPixelPolish || !rawBaseUrl || !polishKey) {
      setEnhancedUrl(null);
      return;
    }
    const cached = getCachedEnhancedDataUrl(polishKey);
    if (cached) {
      setEnhancedUrl(cached);
      return;
    }
    let cancelled = false;
    void requestEnhancedDataUrl(rawBaseUrl, polishOpts, 960)
      .then((res) => {
        if (!cancelled) setEnhancedUrl(res);
      })
      .catch(() => {
        if (!cancelled) setEnhancedUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [needsPixelPolish, rawBaseUrl, polishKey, layer.imageSharpen, layer.imageDenoise]);

  const baseImageUrl = needsPixelPolish && enhancedUrl ? enhancedUrl : rawBaseUrl;
  const showGrain = Boolean(
    hasFilmGrain(polishOpts) && layer.kind !== 'video' && media.kind !== 'video'
  );
  const grainDataUrl = showGrain ? getImageGrainDataUrl(polishOpts.grainMono) : null;
  const grainTileSize = getGrainTileSizePx(polishOpts.grainSize);
  const isTransparentCutout = Boolean(useCutout || layer.imageCutoutApplied);
  const isImageLayer = layer.kind !== 'video' && media.kind !== 'video';
  const [detectedAlpha, setDetectedAlpha] = useState<boolean | undefined>(() =>
    baseImageUrl && isImageLayer ? getCachedUrlTransparency(baseImageUrl) : false
  );

  useEffect(() => {
    if (!baseImageUrl || !isImageLayer || isTransparentCutout) {
      setDetectedAlpha(isTransparentCutout);
      return;
    }
    const cached = getCachedUrlTransparency(baseImageUrl);
    if (cached !== undefined) {
      setDetectedAlpha(cached);
      return;
    }
    let cancelled = false;
    void detectImageUrlTransparency(baseImageUrl).then((hasAlpha) => {
      if (!cancelled) setDetectedAlpha(hasAlpha);
    });
    return () => {
      cancelled = true;
    };
  }, [baseImageUrl, isImageLayer, isTransparentCutout]);

  // Default to masking while alpha is still being inspected for non-JPEG images to prevent 1-frame bleed
  const isTransparentSubject =
    isTransparentCutout || (isImageLayer && Boolean(baseImageUrl) && detectedAlpha !== false);
  const duotoneKey =
    tint.hasDuotone && baseImageUrl && isImageLayer
      ? buildDuotoneCacheKey(baseImageUrl, tint.duotoneShadow, tint.duotoneHighlight, 920)
      : '';
  const [duotoneUrl, setDuotoneUrl] = useState<string | null>(() =>
    duotoneKey ? getCachedDuotoneDataUrl(duotoneKey) : null
  );

  useEffect(() => {
    if (!tint.hasDuotone || !baseImageUrl || !duotoneKey) {
      setDuotoneUrl(null);
      return;
    }
    const cached = getCachedDuotoneDataUrl(duotoneKey);
    if (cached) {
      setDuotoneUrl(cached);
      return;
    }
    let cancelled = false;
    void requestDuotoneDataUrl(baseImageUrl, tint.duotoneShadow, tint.duotoneHighlight, 920)
      .then((res) => {
        if (!cancelled) setDuotoneUrl(res);
      })
      .catch(() => {
        if (!cancelled) setDuotoneUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [tint.hasDuotone, tint.duotoneShadow, tint.duotoneHighlight, baseImageUrl, duotoneKey]);

  const combinedFilter = [layerAsset?.photoFilter, tint.filter].filter(Boolean).join(' ') || undefined;
  const resolvedObjectPosition =
    layer.imagePosX == null && layer.imagePosY == null && layerAsset?.objectPosition
      ? layerAsset.objectPosition
      : `${posX}% ${posY}%`;

  const rimSize = Math.max(0, Math.min(42, layer.imageRimSize ?? 0));
  const rimColor = layer.imageRimColor ?? '#fbbf24';
  const rimDropFilter =
    rimSize > 0
      ? `drop-shadow(0 0 ${Math.round(rimSize * 0.55)}px ${rimColor}) drop-shadow(0 0 ${rimSize}px ${hexToRgba(rimColor, 0.55)})`
      : undefined;

  const frameRadius = maskCss.borderRadius ?? legacyRadius ?? '0';
  const isSoftFade = mask.startsWith('fade-') || mask === 'vignette';

  const outerStyle: CSSProperties = {
    borderRadius: frameRadius,
    clipPath: maskCss.clipPath,
    border:
      borderW > 0 && !maskCss.clipPath && !isSoftFade
        ? `${borderStyle === 'double' ? Math.max(3, borderW) : borderW}px ${borderStyle} ${layer.style.borderColor ?? '#ffffff'}`
        : undefined,
    padding: padCqw > 0 ? `${padCqw}cqw` : undefined,
    backgroundColor: padCqw > 0 ? layer.style.bgColor ?? 'rgba(255,255,255,0.08)' : undefined,
    boxShadow:
      layer.style.boxShadow && !isTransparentSubject && !isSoftFade
        ? '0 16px 46px rgba(0,0,0,0.4)'
        : undefined,
    filter: rimDropFilter,
  };

  const subjectMaskStyle: CSSProperties | undefined =
    isTransparentSubject && isImageLayer && baseImageUrl
      ? {
          WebkitMaskImage: `url("${baseImageUrl}")`,
          maskImage: `url("${baseImageUrl}")`,
          WebkitMaskRepeat: 'no-repeat',
          maskRepeat: 'no-repeat',
          WebkitMaskSize: fit,
          maskSize: fit,
          WebkitMaskPosition: resolvedObjectPosition,
          maskPosition: resolvedObjectPosition,
          transform: scale > 1 ? `scale(${scale})` : undefined,
          transformOrigin: `${posX}% ${posY}%`,
        }
      : undefined;

  const mediaStyle: CSSProperties = {
    objectFit: fit,
    objectPosition: resolvedObjectPosition,
    transform: scale > 1 ? `scale(${scale})` : undefined,
    transformOrigin: `${posX}% ${posY}%`,
    filter: combinedFilter,
  };

  if (!media.url) {
    if (layer.kind === 'video') {
      return (
        <div
          className="flex h-full w-full items-center justify-center overflow-hidden border border-dashed border-white/25 bg-white/5 text-center font-display-sans font-medium text-white/70"
          style={{ ...outerStyle, fontSize: '1.8cqw' }}
        >
          Selecione um vídeo
        </div>
      );
    }
    const placeholderUri = buildSpeakerSilhouetteSvgDataUri(
      layer.imageRimColor ?? layer.style.accentColor ?? '#ffae00',
      layer.style.bgColor ?? '#121010'
    );
    return (
      <div className="group relative h-full w-full overflow-hidden" style={outerStyle}>
        <div
          className="relative h-full w-full overflow-hidden"
          style={{
            borderRadius: padCqw > 0 ? frameRadius : undefined,
            maskImage: maskCss.maskImage,
            WebkitMaskImage: maskCss.WebkitMaskImage,
          }}
        >
          <img
            src={placeholderUri}
            alt={layer.name}
            className="h-full w-full"
            style={{
              objectFit: layer.style.mediaFit ?? 'contain',
              objectPosition: '50% 100%',
              transform: scale > 1 ? `scale(${scale})` : undefined,
              transformOrigin: `${posX}% ${posY}%`,
              filter: combinedFilter,
            }}
          />
        </div>
        {!isPreview && (
          <div className="pointer-events-none absolute inset-x-0 bottom-[26%] flex justify-center opacity-0 transition-opacity group-hover:opacity-100">
            <span
              className="rounded-full bg-black/65 px-2.5 py-0.5 font-display-sans font-semibold uppercase tracking-[0.14em] text-white/90 backdrop-blur-sm"
              style={{ fontSize: '1.5cqw' }}
            >
              Trocar foto
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden" style={outerStyle}>
      <div
        className="relative h-full w-full overflow-hidden"
        style={{
          borderRadius: padCqw > 0 ? frameRadius : undefined,
          maskImage: maskCss.maskImage,
          WebkitMaskImage: maskCss.WebkitMaskImage,
        }}
      >
        {layer.kind === 'video' || media.kind === 'video' ? (
          <video
            src={media.url}
            autoPlay
            loop
            muted
            playsInline
            className="h-full w-full"
            style={mediaStyle}
          />
        ) : (
          <img
            src={baseImageUrl ?? media.url}
            alt={layer.name}
            referrerPolicy="no-referrer"
            className="h-full w-full"
            style={mediaStyle}
          />
        )}
        {tint.hasDuotone && duotoneUrl && layer.kind !== 'video' && media.kind !== 'video' && (
          <img
            src={duotoneUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
            style={{
              ...mediaStyle,
              opacity: tint.duotoneIntensity,
            }}
          />
        )}
        {tint.hasDuotone && !duotoneUrl && isImageLayer && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `linear-gradient(135deg, ${tint.duotoneShadow}, ${tint.duotoneHighlight})`,
              opacity: tint.duotoneIntensity * 0.72,
              mixBlendMode: 'color',
              ...subjectMaskStyle,
            }}
          />
        )}
        {tint.tintOpacity > 0 && tint.tintColor && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundColor: tint.tintColor,
              opacity: tint.tintOpacity,
              mixBlendMode: tint.blendMode,
              ...subjectMaskStyle,
            }}
          />
        )}
        {showGrain && grainDataUrl && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `url("${grainDataUrl}")`,
              backgroundRepeat: 'repeat',
              backgroundSize: `${grainTileSize}px ${grainTileSize}px`,
              opacity: Math.min(0.68, (polishOpts.grain / 100) * 0.62),
              mixBlendMode: 'soft-light',
              ...subjectMaskStyle,
            }}
          />
        )}
      </div>
    </div>
  );
}

function InlineLayerEditor({
  value,
  singleLine,
  noWrap = false,
  style,
  textareaRef,
  onChange,
  onBlur,
  onCommit,
  onCancel,
}: {
  value: string;
  singleLine: boolean;
  noWrap?: boolean;
  style: CSSProperties;
  textareaRef: { current: HTMLTextAreaElement | null };
  onChange: (nextText: string) => void;
  onBlur: () => void;
  onCommit: () => void;
  onCancel: () => void;
}) {
  const autoResize = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.max(el.scrollHeight + 4, 28);
    el.style.height = `${nextHeight}px`;
  };

  useEffect(() => {
    autoResize(textareaRef.current);
  }, [value, singleLine, textareaRef]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    // Place cursor comfortably at the end or allow immediate typing without losing text visibility
    const len = el.value.length;
    try {
      el.setSelectionRange(0, len);
    } catch {
      // Ignore unsupported input types
    }
    const raf = window.requestAnimationFrame(() => {
      autoResize(el);
      try {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      } catch {
        // Ignore older browsers
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [textareaRef]);

  return (
    <div
      className="relative flex min-h-full w-full items-center overflow-visible"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <textarea
        ref={(node) => {
          textareaRef.current = node;
        }}
        rows={singleLine ? 1 : Math.max(1, value.split('\n').length)}
        value={value}
        onChange={(e) => {
          const next = singleLine ? e.target.value.replace(/\n/g, ' ') : e.target.value;
          onChange(next);
        }}
        onBlur={onBlur}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') {
            e.preventDefault();
            onCancel();
          } else if (e.key === 'Enter' && singleLine) {
            e.preventDefault();
            onCommit();
          }
        }}
        className={`w-full min-w-[4.5ch] resize-none overflow-y-auto rounded-md border-none bg-black/45 px-0.5 py-0 shadow-xl outline-none ring-2 ring-blue-400 backdrop-blur-[2px] ${
          noWrap || singleLine ? 'max-w-none' : 'max-w-full'
        }`}
        style={{
          ...style,
          minHeight: '1.15em',
          maxHeight: '62vh',
          cursor: 'text',
          whiteSpace: singleLine ? 'nowrap' : noWrap ? 'pre' : 'pre-wrap',
          overflowX: noWrap || singleLine ? 'visible' : 'hidden',
          overflowWrap: noWrap || singleLine ? 'normal' : 'anywhere',
          wordBreak: noWrap || singleLine ? 'normal' : 'break-word',
        }}
      />
    </div>
  );
}

function StudioLogoLayer({
  churchLogoId,
  churchName,
  layer,
}: {
  churchLogoId?: string | null;
  churchName?: string;
  layer: StudioLayer;
}) {
  const logo = useCustomMediaUrl(churchLogoId ?? null);
  if (logo.url) {
    return (
      <img
        src={logo.url}
        alt={churchName || 'Logo da igreja'}
        referrerPolicy="no-referrer"
        className="h-full w-full drop-shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
        style={{ objectFit: layer.style.mediaFit ?? 'contain' }}
      />
    );
  }
  const initial = (churchName || 'L').trim().slice(0, 1).toUpperCase();
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div
        className="flex aspect-square h-[88%] max-w-[88%] items-center justify-center rounded-full border border-white/35 bg-white/12 font-classic-serif font-bold text-white"
        style={{ fontSize: '3.2cqw' }}
      >
        {initial}
      </div>
    </div>
  );
}

function StudioPixQrLayer({
  layer,
  pixConfig,
  isVertical,
}: {
  layer: StudioLayer;
  pixConfig?: PixOfferConfig;
  isVertical: boolean;
}) {
  const useGlobal = layer.pixUseGlobal !== false;
  const effectiveKey = useGlobal ? pixConfig?.pixKey ?? '' : layer.pixKeyOverride ?? '';
  const effectiveMerchant = useGlobal
    ? pixConfig?.merchantName ?? 'IGREJA'
    : layer.pixMerchantOverride || pixConfig?.merchantName || 'IGREJA';
  const effectiveCity = useGlobal
    ? pixConfig?.merchantCity ?? 'BRASIL'
    : layer.pixCityOverride || pixConfig?.merchantCity || 'BRASIL';

  const payload = useMemo(() => {
    if (!effectiveKey.trim()) return '';
    return buildPixBrCode({
      headline: '',
      subtitle: '',
      pixKey: effectiveKey,
      merchantName: effectiveMerchant,
      merchantCity: effectiveCity,
      bankInfo: pixConfig?.bankInfo ?? '',
      verseText: '',
    });
  }, [effectiveKey, effectiveMerchant, effectiveCity, pixConfig?.bankInfo]);

  const [qrUrl, setQrUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!payload) {
      setQrUrl(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(payload, {
      width: 480,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [payload]);

  const radius = layer.style.borderRadius
    ? `${(layer.style.borderRadius / 10).toFixed(2)}cqw`
    : '2.4cqw';
  const borderWidth = layer.style.borderWidth ?? 2;

  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center overflow-hidden p-[2.2cqw]"
      style={{
        backgroundColor: hexToRgba(layer.style.bgColor ?? '#ffffff', layer.style.bgOpacity ?? 0.98),
        borderRadius: radius,
        border:
          borderWidth > 0
            ? `${borderWidth}px solid ${layer.style.borderColor ?? '#34d399'}`
            : 'none',
        boxShadow: layer.style.boxShadow ? '0 18px 50px rgba(0,0,0,0.42)' : 'none',
        color: layer.style.color ?? '#064e3b',
      }}
    >
      <div className="flex min-h-0 w-full flex-1 items-center justify-center">
        {qrUrl ? (
          <img
            src={qrUrl}
            alt="QR Code PIX"
            className="aspect-square max-h-full max-w-full object-contain"
          />
        ) : (
          <div
            className="flex aspect-square h-[88%] max-w-[88%] items-center justify-center rounded-[1.2cqw] border border-dashed border-slate-300 bg-slate-50 px-[2cqw] text-center font-display-sans font-medium text-slate-600"
            style={{ fontSize: isVertical ? '3.1cqw' : '1.4cqw' }}
          >
            Configure a chave PIX
          </div>
        )}
      </div>
      {layer.pixShowKeyText && effectiveKey && (
        <div
          className="mt-[1.1cqw] max-w-full truncate font-mono font-semibold tabular-nums"
          style={{
            fontSize: `${(layer.style.fontSizeCqw ?? (isVertical ? 2.9 : 1.25)).toFixed(2)}cqw`,
          }}
        >
          {effectiveKey}
        </div>
      )}
      {layer.pixCaption && (
        <div
          className="mt-[0.6cqw] text-center font-display-sans font-semibold opacity-80"
          style={{
            fontSize: `${((layer.style.fontSizeCqw ?? (isVertical ? 2.9 : 1.25)) * 0.92).toFixed(2)}cqw`,
            lineHeight: 1.25,
          }}
        >
          {layer.pixCaption}
        </div>
      )}
    </div>
  );
}

function StudioInstagramQrLayer({
  layer,
  instagramConfig,
  isVertical,
}: {
  layer: StudioLayer;
  instagramConfig?: InstagramConfig;
  isVertical: boolean;
}) {
  const useGlobal = layer.igUseGlobal !== false;
  const rawHandle = useGlobal ? instagramConfig?.handle ?? '' : layer.igHandleOverride ?? '';
  const url = useMemo(() => buildInstagramUrl(rawHandle), [rawHandle]);
  const display = useMemo(() => formatInstagramDisplay(rawHandle), [rawHandle]);

  const [qrUrl, setQrUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!url) {
      setQrUrl(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(url, {
      width: 480,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((res) => {
        if (!cancelled) setQrUrl(res);
      })
      .catch(() => {
        if (!cancelled) setQrUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  const radius = layer.style.borderRadius
    ? `${(layer.style.borderRadius / 10).toFixed(2)}cqw`
    : '2.4cqw';
  const borderWidth = layer.style.borderWidth ?? 2;

  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center overflow-hidden p-[2.2cqw]"
      style={{
        backgroundColor: hexToRgba(layer.style.bgColor ?? '#ffffff', layer.style.bgOpacity ?? 0.98),
        borderRadius: radius,
        border:
          borderWidth > 0
            ? `${borderWidth}px solid ${layer.style.borderColor ?? '#f472b6'}`
            : 'none',
        boxShadow: layer.style.boxShadow ? '0 18px 50px rgba(0,0,0,0.42)' : 'none',
        color: layer.style.color ?? '#831843',
      }}
    >
      <div className="flex min-h-0 w-full flex-1 items-center justify-center">
        {qrUrl ? (
          <img
            src={qrUrl}
            alt={`QR Code Instagram ${display}`}
            className="aspect-square max-h-full max-w-full object-contain"
          />
        ) : (
          <div
            className="flex aspect-square h-[88%] max-w-[88%] items-center justify-center rounded-[1.2cqw] border border-dashed border-slate-300 bg-slate-50 px-[2cqw] text-center font-display-sans font-medium text-slate-600"
            style={{ fontSize: isVertical ? '3.1cqw' : '1.4cqw' }}
          >
            Configure o @ do Instagram
          </div>
        )}
      </div>
      {display && (
        <div
          className="mt-[1.1cqw] max-w-full truncate font-display-sans font-extrabold"
          style={{
            fontSize: `${((layer.style.fontSizeCqw ?? (isVertical ? 3.2 : 1.4)) * 1.15).toFixed(2)}cqw`,
          }}
        >
          {display}
        </div>
      )}
      {layer.igCaption && (
        <div
          className="mt-[0.5cqw] text-center font-display-sans font-semibold opacity-75"
          style={{
            fontSize: `${((layer.style.fontSizeCqw ?? (isVertical ? 3.0 : 1.25)) * 0.92).toFixed(2)}cqw`,
            lineHeight: 1.25,
          }}
        >
          {layer.igCaption}
        </div>
      )}
    </div>
  );
}

function StudioCountdownLayer({
  layer,
  startedAt,
  disableAnimations,
}: {
  layer: StudioLayer;
  startedAt: number;
  disableAnimations?: boolean;
}) {
  const styleMode = layer.countdownStyle ?? 'classic';
  const clockSvgUid = useId().replace(/:/g, '');

  const computeRemainingMs = () => {
    if (layer.countdownMode === 'target-time' && layer.countdownTargetTime) {
      const [hStr, mStr] = layer.countdownTargetTime.split(':');
      const h = Number(hStr);
      const m = Number(mStr);
      if (Number.isFinite(h) && Number.isFinite(m)) {
        const now = new Date();
        const target = new Date(now);
        target.setHours(h, m, 0, 0);
        if (target.getTime() < now.getTime() - 60_000) {
          target.setDate(target.getDate() + 1);
        }
        return Math.max(0, target.getTime() - now.getTime());
      }
    }
    const durMs = Math.max(0, (layer.countdownDurationSec ?? 300) * 1000);
    const elapsedMs = Math.max(0, Date.now() - startedAt);
    return Math.max(0, durMs - elapsedMs);
  };

  const [remainingMs, setRemainingMs] = useState<number>(computeRemainingMs);
  const remaining = Math.ceil(remainingMs / 1000);
  const [tickVersion, setTickVersion] = useState<number>(0);
  const prevLabelRef = useRef<string>('');

  useEffect(() => {
    const initialMs = computeRemainingMs();
    setRemainingMs(initialMs);
    if (disableAnimations) return;
    if (layer.countdownMode !== 'target-time' && initialMs <= 0) return;

    const intervalMs = styleMode === 'newyear-clock' ? 120 : 250;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const nextMs = computeRemainingMs();
      const nextSec = Math.ceil(nextMs / 1000);
      setRemainingMs((prevMs) => {
        if (Math.ceil(prevMs / 1000) !== nextSec) {
          setTickVersion((v) => v + 1);
        }
        return nextMs;
      });
      if (layer.countdownMode !== 'target-time' && nextMs <= 0) {
        window.clearInterval(id);
      }
    }, intervalMs);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layer.countdownMode, layer.countdownDurationSec, layer.countdownTargetTime, startedAt, disableAnimations, styleMode]);

  const finished = remaining === 0;
  const hasFinishMsg = finished && Boolean(layer.countdownFinishText);
  const label = hasFinishMsg ? layer.countdownFinishText! : formatClock(remaining);
  const prevLabel = prevLabelRef.current;
  useEffect(() => {
    prevLabelRef.current = label;
  }, [label]);

  const digitMotion = layer.countdownDigitMotion ?? 'none';
  const isUrgent = Boolean(layer.countdownUrgentPulse && !finished && remaining > 0 && remaining <= 60);
  const urgentColor = layer.countdownUrgentColor ?? '#f87171';
  const effectiveColor = isUrgent ? urgentColor : layer.style.color ?? '#f8f5ee';
  const fontSize = hasFinishMsg
    ? (layer.style.fontSizeCqw ?? 10) * 0.42
    : layer.style.fontSizeCqw ?? 10;

  const fontStyleBase: CSSProperties = {
    fontFamily: resolveStudioFontCss(layer.style.fontFamily ?? (styleMode === 'split-flap' ? 'mono' : 'anton')),
    fontSize: `${fontSize.toFixed(2)}cqw`,
    fontWeight: layer.style.fontWeight ?? (styleMode === 'sculpted' ? 800 : 700),
    textAlign: layer.style.textAlign ?? 'center',
    letterSpacing: hasFinishMsg ? '0.12em' : `${layer.style.letterSpacingEm ?? 0.02}em`,
    lineHeight: 1.02,
  };

  if (styleMode === 'newyear-clock') {
    const dialBg = layer.style.bgColor ?? '#fbf6eb';
    const goldColor = layer.style.accentColor ?? layer.style.color ?? '#d4a03a';
    const dialUrl = getOrnateGoldClockDialDataUrl(dialBg, goldColor, 768);
    const angles = computeNewYearClockAngles(disableAnimations ? remaining : remainingMs / 1000);
    const showDigital = layer.countdownShowDigital !== false;
    const digitalText = formatClock(remaining);
    const finishHeadline = layer.countdownFinishText?.trim() || 'FELIZ ANO NOVO!';
    const goldLight = shadeHex(goldColor, 0.72);
    const goldDark = shadeHex(goldColor, -0.48);
    const finishFs = Math.max(4.4, (layer.style.fontSizeCqw ?? 5.2) * 1.45);
    const digitalFs = Math.max(2.6, (layer.style.fontSizeCqw ?? 4.6) * 0.9);
    const isLightDial = (() => {
      const clean = dialBg.replace('#', '');
      const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean.slice(0, 6), 16);
      const r = (n >> 16) & 255;
      const g = (n >> 8) & 255;
      const b = n & 255;
      return (0.299 * r + 0.587 * g + 0.114 * b) / 255 >= 0.54;
    })();

    return (
      <div className="relative flex h-full w-full items-center justify-center select-none">
        <div
          className="relative aspect-square h-full max-h-full max-w-full transition-opacity duration-1000"
          style={{
            opacity: finished ? 0.24 : 1,
            filter: finished ? 'blur(0.4px) saturate(0.88)' : undefined,
          }}
        >
          {dialUrl && (
            <img
              src={dialUrl}
              alt=""
              draggable={false}
              className="h-full w-full object-contain"
            />
          )}

          <svg
            viewBox="-100 -100 200 200"
            className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          >
            <defs>
              <linearGradient id={`ny-hand-grad-${clockSvgUid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={goldLight} />
                <stop offset="48%" stopColor={goldColor} />
                <stop offset="100%" stopColor={goldDark} />
              </linearGradient>
              <radialGradient id={`ny-cap-grad-${clockSvgUid}`} cx="35%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#fff9db" />
                <stop offset="48%" stopColor={goldColor} />
                <stop offset="100%" stopColor={goldDark} />
              </radialGradient>
              <filter id={`ny-hand-shadow-${clockSvgUid}`} x="-30%" y="-30%" width="160%" height="160%">
                <feDropShadow dx="1" dy="2.5" stdDeviation="2.2" floodColor="#231403" floodOpacity="0.42" />
              </filter>
            </defs>

            <g
              transform={`rotate(${angles.hourDeg.toFixed(2)})`}
              filter={`url(#ny-hand-shadow-${clockSvgUid})`}
            >
              <path
                d="M 0,10 L 3.4,4 L 2.7,-24 C 5.8,-30 6,-36 0,-45 C -6,-36 -5.8,-30 -2.7,-24 L -3.4,4 Z M 0,-39 C 2.2,-34 2.2,-30 0,-26.5 C -2.2,-30 -2.2,-34 0,-39 Z"
                fill={`url(#ny-hand-grad-${clockSvgUid})`}
                fillRule="evenodd"
                stroke="#fff7d6"
                strokeWidth="0.5"
              />
            </g>

            <g
              transform={`rotate(${angles.minuteDeg.toFixed(2)})`}
              filter={`url(#ny-hand-shadow-${clockSvgUid})`}
            >
              <path
                d="M 0,14 L 2.4,5 L 1.9,-38 C 4.4,-45 4.4,-54 0,-66 C -4.4,-54 -4.4,-45 -1.9,-38 L -2.4,5 Z M 0,-58 C 1.5,-52 1.5,-47 0,-42 C -1.5,-47 -1.5,-52 0,-58 Z"
                fill={`url(#ny-hand-grad-${clockSvgUid})`}
                fillRule="evenodd"
                stroke="#fff7d6"
                strokeWidth="0.45"
              />
            </g>

            <g
              transform={`rotate(${angles.secondDeg.toFixed(2)})`}
              filter={`url(#ny-hand-shadow-${clockSvgUid})`}
            >
              <line
                x1="0"
                y1="19"
                x2="0"
                y2="-70"
                stroke={goldLight}
                strokeWidth="1.25"
                strokeLinecap="round"
              />
              <circle cx="0" cy="15.5" r="2.3" fill={goldColor} stroke="#fff7d6" strokeWidth="0.4" />
            </g>

            <circle
              cx="0"
              cy="0"
              r="5.2"
              fill={`url(#ny-cap-grad-${clockSvgUid})`}
              stroke="#fff7d6"
              strokeWidth="0.45"
              filter={`url(#ny-hand-shadow-${clockSvgUid})`}
            />
          </svg>

          {showDigital && !finished && (
            <div
              className="pointer-events-none absolute left-1/2 top-[67%] -translate-x-1/2 -translate-y-1/2"
              style={{
                paddingInline: '2.1cqw',
                paddingBlock: '0.55cqw',
                borderRadius: '999px',
                background: isLightDial
                  ? 'linear-gradient(180deg, rgba(255,252,243,0.9) 0%, rgba(240,224,193,0.88) 100%)'
                  : 'linear-gradient(180deg, rgba(28,21,13,0.88) 0%, rgba(12,9,6,0.94) 100%)',
                border: `1px solid ${rgbaFromHex(goldColor, 0.55)}`,
                boxShadow: '0 4px 14px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.45)',
              }}
            >
              <span
                className="block font-bold leading-none tabular-nums"
                style={{
                  fontFamily: resolveStudioFontCss(layer.style.fontFamily ?? 'classic'),
                  fontSize: `${digitalFs.toFixed(2)}cqw`,
                  color: isUrgent
                    ? urgentColor
                    : isLightDial
                      ? shadeHex(goldColor, -0.45)
                      : goldLight,
                  letterSpacing: '0.1em',
                }}
              >
                {digitalText}
              </span>
            </div>
          )}
        </div>

        {finished && (
          <>
            {!disableAnimations && (
              <>
                <div
                  aria-hidden
                  className="studio-respect-reduced pointer-events-none absolute inset-[-22%] rounded-full"
                  style={{
                    background:
                      'conic-gradient(from 0deg, transparent 0deg, rgba(255,244,200,0.5) 12deg, transparent 26deg, rgba(255,222,130,0.38) 54deg, transparent 74deg, rgba(255,244,200,0.48) 108deg, transparent 132deg, rgba(255,214,110,0.4) 170deg, transparent 196deg, rgba(255,248,218,0.52) 232deg, transparent 258deg, rgba(255,220,128,0.36) 295deg, transparent 330deg, rgba(255,244,200,0.46) 352deg, transparent 360deg)',
                    mixBlendMode: 'screen',
                    filter: 'blur(3px)',
                    animation: 'studio-midnight-rays 4.2s ease-out forwards',
                  }}
                />
                <div
                  aria-hidden
                  className="studio-respect-reduced pointer-events-none absolute inset-[-25%] rounded-full"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(255,253,242,1) 0%, rgba(255,232,162,0.88) 22%, rgba(245,192,72,0.38) 48%, transparent 72%)',
                    mixBlendMode: 'screen',
                    animation: 'studio-midnight-flash 2.1s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                  }}
                />
              </>
            )}

            <div
              className="studio-respect-reduced relative z-20 flex max-w-[92%] flex-col items-center justify-center px-3 text-center"
              style={{
                animation: !disableAnimations
                  ? 'studio-midnight-reveal 950ms cubic-bezier(0.22, 1, 0.36, 1) both'
                  : undefined,
              }}
            >
              <span
                className="font-bold uppercase leading-[1.04]"
                style={{
                  fontFamily: resolveStudioFontCss(layer.style.fontFamily ?? 'classic'),
                  fontSize: `${finishFs.toFixed(2)}cqw`,
                  letterSpacing: '0.09em',
                  backgroundImage: `linear-gradient(180deg, #fff6cf 0%, ${goldColor} 45%, ${goldDark} 78%, ${goldLight} 100%)`,
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  color: 'transparent',
                  filter: 'drop-shadow(0 3px 10px rgba(82,48,6,0.38))',
                }}
              >
                {finishHeadline}
              </span>
            </div>
          </>
        )}
      </div>
    );
  }

  if (styleMode === 'split-flap' && !finished) {
    const groups = label.split(':');
    const cardBg = layer.style.bgColor ?? '#181a1f';
    const cardTop = shadeHex(cardBg, 0.14);
    const cardMid = cardBg;
    const cardBot = shadeHex(cardBg, -0.28);
    const cardBotTop = shadeHex(cardBg, -0.14);
    const prevGroups = prevLabel ? prevLabel.split(':') : groups;

    return (
      <div
        className="studio-respect-reduced flex h-full w-full items-center justify-center gap-[1.1cqw] tabular-nums"
        style={{
          ...fontStyleBase,
          animation:
            isUrgent && !disableAnimations
              ? 'studio-urgent-pulse 1.15s ease-in-out infinite'
              : undefined,
        }}
      >
        {groups.map((group, gIdx) => {
          const changed = prevGroups[gIdx] !== group && tickVersion > 0;
          const animName =
            !disableAnimations && changed
              ? digitMotion === 'flip'
                ? 'studio-digit-flip'
                : digitMotion === 'pulse'
                  ? 'studio-digit-pulse'
                  : undefined
              : undefined;
          return (
            <div key={`g-${gIdx}`} className="flex items-center gap-[1.1cqw]">
              {gIdx > 0 && (
                <div className="flex flex-col items-center justify-center gap-[1.5cqw] px-[0.2cqw]">
                  <span
                    className="block rounded-full"
                    style={{
                      width: `${Math.max(0.55, fontSize * 0.11).toFixed(2)}cqw`,
                      height: `${Math.max(0.55, fontSize * 0.11).toFixed(2)}cqw`,
                      backgroundColor: effectiveColor,
                      boxShadow: '0 2px 6px rgba(0,0,0,0.65), inset 0 1px 1px rgba(255,255,255,0.45)',
                    }}
                  />
                  <span
                    className="block rounded-full"
                    style={{
                      width: `${Math.max(0.55, fontSize * 0.11).toFixed(2)}cqw`,
                      height: `${Math.max(0.55, fontSize * 0.11).toFixed(2)}cqw`,
                      backgroundColor: effectiveColor,
                      boxShadow: '0 2px 6px rgba(0,0,0,0.65), inset 0 1px 1px rgba(255,255,255,0.45)',
                    }}
                  />
                </div>
              )}
              <div
                key={`flap-${gIdx}-${changed ? tickVersion : 0}`}
                className="studio-respect-reduced relative flex items-center justify-center overflow-hidden"
                style={{
                  minWidth: `${(fontSize * 1.48).toFixed(2)}cqw`,
                  height: `${(fontSize * 1.32).toFixed(2)}cqw`,
                  paddingInline: `${(fontSize * 0.16).toFixed(2)}cqw`,
                  borderRadius: `${Math.max(0.5, fontSize * 0.1).toFixed(2)}cqw`,
                  backgroundImage: `linear-gradient(180deg, ${cardTop} 0%, ${cardMid} 49%, ${cardBot} 50%, ${cardBotTop} 52%, ${cardBot} 100%)`,
                  boxShadow:
                    '0 18px 36px rgba(0,0,0,0.62), 0 4px 10px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.28), inset 0 -2px 0 rgba(0,0,0,0.65)',
                  border: '1px solid rgba(255,255,255,0.12)',
                  color: effectiveColor,
                  animation: animName
                    ? `${animName} ${digitMotion === 'flip' ? '340ms' : '240ms'} cubic-bezier(0.22, 1, 0.36, 1) both`
                    : undefined,
                  transformOrigin: '50% 50%',
                }}
              >
                {/* Brushed subtle grain inside card */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage: 'url(/studio-realistic/tex-brushed-metal.jpg)',
                    backgroundSize: '300px auto',
                    mixBlendMode: 'overlay',
                    opacity: 0.22,
                  }}
                />
                {/* Top specular sheen */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 top-0 h-1/2"
                  style={{
                    backgroundImage:
                      'linear-gradient(180deg, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0.01) 100%)',
                  }}
                />
                <span
                  className="relative z-10 font-bold leading-none"
                  style={{
                    textShadow: '0 3px 6px rgba(0,0,0,0.55)',
                  }}
                >
                  {group}
                </span>
                {/* Mechanical center hinge crease */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 top-1/2 z-20 h-[2px] -translate-y-1/2"
                  style={{
                    backgroundColor: 'rgba(0,0,0,0.72)',
                    boxShadow: '0 1px 0 rgba(255,255,255,0.12)',
                  }}
                />
                {/* Tiny side hinge pins */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute left-[2px] top-1/2 z-30 h-[10%] w-[3px] -translate-y-1/2 rounded-full bg-black/80"
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute right-[2px] top-1/2 z-30 h-[10%] w-[3px] -translate-y-1/2 rounded-full bg-black/80"
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  if (styleMode === 'sculpted') {
    const baseStyle = buildTextInnerStyle({ ...layer.style, color: effectiveColor });
    const shadowCol = rgbaFromHex('#000000', 0.62);
    const sculptedShadow = `0 2px 0 ${shadeHex(effectiveColor, -0.52)}, 0 4px 0 ${shadeHex(effectiveColor, -0.66)}, 0 12px 24px ${shadowCol}, 0 22px 46px rgba(0,0,0,0.52)`;
    const chars = label.split('');
    const prevChars = prevLabel.split('');
    return (
      <div
        className="studio-respect-reduced flex h-full w-full items-center justify-center tabular-nums"
        style={{
          ...fontStyleBase,
          animation:
            isUrgent && !disableAnimations
              ? 'studio-urgent-pulse 1.15s ease-in-out infinite'
              : undefined,
        }}
      >
        <span className="inline-flex items-center justify-center" style={{ ...baseStyle, textShadow: sculptedShadow }}>
          {chars.map((ch, idx) => {
            const changed = prevChars[idx] !== ch && tickVersion > 0 && ch !== ':';
            const animName =
              !disableAnimations && changed
                ? digitMotion === 'flip'
                  ? 'studio-digit-flip'
                  : digitMotion === 'pulse'
                    ? 'studio-digit-pulse'
                    : undefined
                : undefined;
            return (
              <span
                key={`sc-${idx}-${changed ? tickVersion : 0}`}
                className="studio-respect-reduced inline-block"
                style={{
                  animation: animName
                    ? `${animName} ${digitMotion === 'flip' ? '320ms' : '240ms'} cubic-bezier(0.22, 1, 0.36, 1) both`
                    : undefined,
                }}
              >
                {ch}
              </span>
            );
          })}
        </span>
      </div>
    );
  }

  // Classic style (with optional urgent pulse & digit motion)
  return (
    <div
      className="studio-respect-reduced flex h-full w-full items-center justify-center tabular-nums"
      style={{
        ...fontStyleBase,
        animation:
          isUrgent && !disableAnimations
            ? 'studio-urgent-pulse 1.15s ease-in-out infinite'
            : undefined,
      }}
    >
      <span
        key={digitMotion !== 'none' && !disableAnimations ? tickVersion : 'static'}
        className="studio-respect-reduced"
        style={{
          ...buildTextInnerStyle({ ...layer.style, color: effectiveColor }),
          animation:
            !disableAnimations && tickVersion > 0 && digitMotion === 'pulse'
              ? 'studio-digit-pulse 220ms ease-out both'
              : !disableAnimations && tickVersion > 0 && digitMotion === 'flip'
                ? 'studio-digit-flip 300ms ease-out both'
                : undefined,
        }}
      >
        {label}
      </span>
    </div>
  );
}

// ─── Main StudioArtCanvas Component ──────────────────────────────────────────

export function StudioArtCanvas({
  art,
  pixConfig,
  instagramConfig,
  churchLogoId,
  churchName,
  replayKey = 0,
  countdownStartedAt,
  isPreview = false,
  renderLayerOverlay,
  selectedLayerIds,
  stageOverlay,
  snapGuides = [],
  disableAnimations = false,
  editingLayerId = null,
  onFinishInlineEdit,
  onCancelInlineEdit,
}: StudioArtCanvasProps) {
  const artRatio = getStudioArtDimensions(art).ratio;
  const isVertical = artRatio < 0.9;
  const [mountTime] = useState<number>(() => Date.now());
  const effectiveCountdownStart = countdownStartedAt ?? mountTime;
  const [, setExtraFontTick] = useState(0);

  useEffect(() => {
    return subscribeExtraFontLoaded(() => {
      setExtraFontTick((t) => t + 1);
    });
  }, []);

  const isInteractiveCanvas = Boolean(onFinishInlineEdit) || Boolean(renderLayerOverlay);
  const freezeBackground = disableAnimations || isInteractiveCanvas;
  useEffect(() => {
    if (isPreview && !isInteractiveCanvas) return;
    void ensureExtraFontsForArt(art);
  }, [art, isPreview, isInteractiveCanvas]);

  const [inlineDraft, setInlineDraft] = useState<{
    layerId: string;
    text: string;
    singleLine: boolean;
  } | null>(null);
  const inlineActionRef = useRef<'commit' | 'cancel' | null>(null);
  const inlineDoneRef = useRef(false);
  const inlineBlurTimerRef = useRef<number | null>(null);
  const inlineTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const inlineDraftRef = useRef<{ layerId: string; text: string } | null>(null);

  const clearInlineBlurTimer = () => {
    if (inlineBlurTimerRef.current !== null) {
      window.clearTimeout(inlineBlurTimerRef.current);
      inlineBlurTimerRef.current = null;
    }
  };

  useEffect(() => {
    clearInlineBlurTimer();
    inlineActionRef.current = null;
    inlineDoneRef.current = false;
    if (!editingLayerId || !onFinishInlineEdit) {
      setInlineDraft(null);
      inlineDraftRef.current = null;
      return;
    }
    const target = art.layers.find((l) => l.id === editingLayerId);
    if (!target || (target.kind !== 'text' && target.kind !== 'badge')) {
      setInlineDraft(null);
      inlineDraftRef.current = null;
      return;
    }
    const nextDraft = {
      layerId: target.id,
      text: target.text ?? '',
      singleLine: target.kind === 'badge',
    };
    setInlineDraft(nextDraft);
    inlineDraftRef.current = { layerId: nextDraft.layerId, text: nextDraft.text };
    return () => clearInlineBlurTimer();
    // Only re-initialize when switching which layer is being edited
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingLayerId, Boolean(onFinishInlineEdit)]);

  const commitInlineEdit = () => {
    clearInlineBlurTimer();
    if (inlineDoneRef.current) return;
    const current = inlineDraftRef.current;
    if (!current || !onFinishInlineEdit) return;
    inlineDoneRef.current = true;
    inlineActionRef.current = 'commit';
    onFinishInlineEdit(current.layerId, current.text);
  };

  const cancelInlineEdit = () => {
    clearInlineBlurTimer();
    if (inlineDoneRef.current) return;
    inlineDoneRef.current = true;
    inlineActionRef.current = 'cancel';
    onCancelInlineEdit?.();
  };

  const handleInlineBlur = () => {
    clearInlineBlurTimer();
    if (inlineDoneRef.current || inlineActionRef.current !== null) return;
    // Defer briefly so touch pointerdown/click on Cancelar or Concluir wins cleanly on iOS/Android
    inlineBlurTimerRef.current = window.setTimeout(() => {
      inlineBlurTimerRef.current = null;
      if (inlineDoneRef.current || inlineActionRef.current !== null) return;
      commitInlineEdit();
    }, 120);
  };

  const editingLayerObj =
    editingLayerId && onFinishInlineEdit
      ? art.layers.find(
          (l) => l.id === editingLayerId && (l.kind === 'text' || l.kind === 'badge')
        ) ?? null
      : null;

  const bg = art.background;
  const bgTheme = useMemo(() => getThemeById(bg.themeId), [bg.themeId]);
  const bgMedia = useCustomMediaUrl(bg.kind === 'media' ? bg.mediaId : null);
  const bgMediaAsset = useMemo(
    () => (bg.kind === 'media' ? getStudioAssetById(bg.mediaId) : undefined),
    [bg.kind, bg.mediaId]
  );

  const orderedLayers = useMemo(
    () => [...art.layers].sort((a, b) => a.zIndex - b.zIndex),
    [art.layers]
  );

  const gradientCss = useMemo(() => {
    const [c1, c2, c3] = bg.gradientColors;
    return buildAsymmetricSmokeCss([c1, c2, c3], bg.gradientStyle, bg.gradientAngle);
  }, [bg.gradientAngle, bg.gradientColors, bg.gradientStyle]);

  const meshCss = useMemo(() => {
    const [m1, m2, m3, m4] = bg.meshColors ?? [
      bg.gradientColors[0] || '#050b18',
      bg.gradientColors[1] || '#1d4ed8',
      bg.gradientColors[2] || '#7c3aed',
      '#090d16',
    ];
    return {
      base: m1,
      layers: `radial-gradient(at 14% 18%, ${m2} 0px, transparent 58%), radial-gradient(at 86% 20%, ${m3} 0px, transparent 56%), radial-gradient(at 78% 86%, ${m2} 0px, transparent 55%), radial-gradient(at 18% 84%, ${m4} 0px, transparent 58%)`,
    };
  }, [bg.meshColors, bg.gradientColors]);

  const patternData = useMemo(
    () => buildPatternDataUri(bg.patternId, bg.patternColor ?? '#ffffff'),
    [bg.patternId, bg.patternColor]
  );

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden bg-black"
      style={{ containerType: 'inline-size' }}
    >
      {/* Background Layer */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ filter: bg.blurPx > 0 ? `blur(${bg.blurPx}px)` : undefined }}
      >
        {bg.kind === 'theme' &&
          (freezeBackground && bgTheme.backdropImageUrl ? (
            <div className="relative h-full w-full overflow-hidden bg-black">
              <img
                src={bgTheme.backdropImageUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
                style={
                  bgTheme.effect === 'cross' || bgTheme.preserveColor
                    ? bgTheme.photoFilter || bgTheme.objectPosition
                      ? {
                          filter: bgTheme.photoFilter,
                          objectPosition: bgTheme.objectPosition,
                        }
                      : undefined
                    : {
                        filter: bgTheme.minimal
                          ? 'grayscale(0.75) contrast(1.1) brightness(0.42)'
                          : 'grayscale(0.45) contrast(1.1) brightness(0.88)',
                        opacity: bgTheme.minimal ? 0.56 : 1,
                        objectPosition: bgTheme.objectPosition,
                      }
                }
              />
              {bgTheme.effect !== 'cross' && !bgTheme.preserveColor && (
                <>
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background: `linear-gradient(135deg, ${bgTheme.midColor} 0%, ${bgTheme.glowColor} 58%, ${bgTheme.accentColor} 100%)`,
                      mixBlendMode: 'color',
                      opacity: bgTheme.minimal ? 0.55 : 0.86,
                    }}
                  />
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background: `radial-gradient(ellipse 78% 70% at 50% 38%, ${bgTheme.accentColor}4d 0%, ${bgTheme.glowColor}30 48%, transparent 82%)`,
                      mixBlendMode: 'soft-light',
                      opacity: bgTheme.minimal ? 0.36 : 0.78,
                    }}
                  />
                </>
              )}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `radial-gradient(ellipse 74% 72% at 50% 46%, transparent 28%, ${bgTheme.baseColor}${bgTheme.minimal ? 'ee' : 'b8'} 100%)`,
                }}
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `radial-gradient(circle at 50% 48%, rgba(0,0,0,${(bg.scrimOpacity * 0.45).toFixed(2)}) 0%, rgba(0,0,0,${bg.scrimOpacity.toFixed(2)}) 100%)`,
                }}
              />
            </div>
          ) : (
            <AtmosphericCanvas
              theme={bgTheme}
              motionSpeed={freezeBackground ? 0 : bg.motionSpeed}
              smokeSpeed={freezeBackground ? 0 : 0.85}
              scrimOpacity={bg.scrimOpacity}
              isPreview={isPreview}
            />
          ))}

        {(bg.kind === 'solid' || bg.kind === 'pattern') && (
          <div className="h-full w-full" style={{ backgroundColor: bg.solidColor }} />
        )}

        {bg.kind === 'gradient' && (
          <div
            className={`absolute inset-0 ${
              bg.gradientAnimated && !freezeBackground
                ? 'studio-bg-animated studio-respect-reduced'
                : ''
            }`}
            style={{ background: gradientCss }}
          />
        )}

        {bg.kind === 'mesh' && (
          <div className="absolute inset-0" style={{ backgroundColor: meshCss.base }}>
            <div
              className={`absolute -inset-[10%] ${
                bg.gradientAnimated && !freezeBackground ? 'studio-respect-reduced' : ''
              }`}
              style={{
                backgroundImage: meshCss.layers,
                animation:
                  bg.gradientAnimated && !freezeBackground
                    ? `studio-mesh-blob ${(18 / Math.max(0.25, bg.motionSpeed || 1)).toFixed(1)}s ease-in-out infinite`
                    : undefined,
              }}
            />
          </div>
        )}

        {bg.kind === 'media' && (
          <>
            {bgMedia.url ? (
              bgMedia.kind === 'video' || bg.mediaKind === 'video' ? (
                <video
                  src={bgMedia.url}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="h-full w-full"
                  style={{ objectFit: bg.mediaFit ?? 'cover' }}
                />
              ) : (
                <img
                  src={bgMedia.url}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="h-full w-full"
                  style={{
                    objectFit: bg.mediaFit ?? 'cover',
                    filter: bgMediaAsset?.photoFilter,
                    objectPosition: bgMediaAsset?.objectPosition,
                  }}
                />
              )
            ) : (
              <div className="h-full w-full" style={{ background: gradientCss }} />
            )}
          </>
        )}

        {/* Geometric / Sacred SVG Pattern Overlay */}
        {patternData && (bg.patternOpacity ?? 0.16) > 0 && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: patternData.uri,
              backgroundSize: `${Math.round(patternData.tileSize * (bg.patternScale ?? 1))}px ${Math.round(patternData.tileSize * (bg.patternScale ?? 1))}px`,
              opacity: Math.max(0, Math.min(1, bg.patternOpacity ?? 0.16)),
            }}
          />
        )}

        {/* Animated Atmosphere / Light / Particle Overlay */}
        <StudioAtmosphereOverlay
          effect={bg.overlayEffect}
          color={bg.overlayColor}
          intensity={bg.overlayIntensity}
          motionSpeed={bg.motionSpeed}
          disableAnimations={freezeBackground}
        />

        {/* Procedural Surface Texture */}
        <StudioTextureLayer textureId={bg.textureId} opacity={bg.textureOpacity} />

        {/* Vignette */}
        {(bg.vignetteStrength ?? 0) > 0 && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,${Math.max(0, Math.min(0.92, (bg.vignetteStrength ?? 0) * 0.85))}) 100%)`,
            }}
          />
        )}

        {/* Scrim */}
        {bg.kind !== 'theme' && bg.scrimOpacity > 0 && (
          <div
            className="absolute inset-0"
            style={{
              backgroundColor: `rgba(0,0,0,${Math.max(0, Math.min(0.9, bg.scrimOpacity))})`,
            }}
          />
        )}
      </div>

      {/* Content Layers (no z-index stacking context so mixBlendMode blends against background) */}
      <div className="relative h-full w-full">
        {orderedLayers.map((layer) => {
          if (!layer.visible) return null;

          const entranceName = !disableAnimations
            ? ENTRANCE_KEYFRAMES[layer.anim.entrance] ?? null
            : null;
          const loopName = !disableAnimations ? LOOP_KEYFRAMES[layer.anim.loop] ?? null : null;

          const entranceStyle: CSSProperties = entranceName
            ? {
                animation: `${entranceName} ${layer.anim.entranceDurationMs}ms ${easingCss(layer.anim.entranceEasing)} ${layer.anim.entranceDelayMs}ms both`,
              }
            : {};

          const loopStyle: CSSProperties = loopName
            ? {
                animation: `${loopName} ${Math.max(1.2, layer.anim.loopDurationSec)}s ${
                  layer.anim.loop === 'spin-slow' || layer.anim.loop === 'spin-reverse'
                    ? 'linear'
                    : 'ease-in-out'
                } ${layer.anim.entranceDelayMs + (entranceName ? layer.anim.entranceDurationMs : 0)}ms infinite`,
                willChange: 'transform, opacity, filter',
              }
            : {};

          const radius = layer.style.borderRadius
            ? `${(layer.style.borderRadius / 10).toFixed(2)}cqw`
            : undefined;
          const hasBg = typeof layer.style.bgOpacity === 'number' && layer.style.bgOpacity > 0;
          const borderW = layer.style.borderWidth ?? 0;
          const layerFilter = buildLayerFilterCss(layer.style);

          const cardBgStyle: CSSProperties =
            layer.style.cardGradient && layer.style.cardGradient.length >= 2
              ? {
                  backgroundImage: `linear-gradient(${layer.style.cardGradientAngle ?? 135}deg, ${layer.style.cardGradient[0]}, ${layer.style.cardGradient[1]})`,
                }
              : {
                  backgroundColor: hexToRgba(
                    layer.style.bgColor ?? '#0f172a',
                    layer.style.bgOpacity ?? 0.45
                  ),
                };

          const renderContent = () => {
            switch (layer.kind) {
              case 'graphic':
                return <StudioGraphicLayer layer={layer} />;

              case 'shape': {
                const variant = layer.style.shapeVariant ?? 'rect';
                const strokeColor = layer.style.borderColor ?? '#ffffff';
                const strokePx = Math.max(1, borderW || 4);

                if (variant === 'line') {
                  return (
                    <div
                      className="h-full w-full"
                      style={{
                        ...cardBgStyle,
                        borderRadius: '999px',
                      }}
                    />
                  );
                }

                if (variant === 'circle' || variant === 'ring') {
                  return (
                    <div
                      className="h-full w-full rounded-full"
                      style={{
                        ...(variant === 'ring' ? { backgroundColor: 'transparent' } : cardBgStyle),
                        border:
                          borderW > 0 || variant === 'ring'
                            ? `${Math.max(1, borderW || 4)}px solid ${strokeColor}`
                            : 'none',
                        backdropFilter: layer.style.backdropBlurPx
                          ? `blur(${layer.style.backdropBlurPx}px)`
                          : undefined,
                      }}
                    />
                  );
                }

                // Hollow / border-only SVG shapes (polygons & arch where CSS border gets clipped)
                if (
                  variant === 'triangle-outline' ||
                  variant === 'diamond-outline' ||
                  variant === 'hexagon-outline' ||
                  variant === 'arch-outline' ||
                  variant === 'corner-frame'
                ) {
                  return (
                    <svg
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      className="h-full w-full overflow-visible"
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={strokePx}
                      strokeLinecap={variant === 'corner-frame' ? 'square' : 'round'}
                      strokeLinejoin="round"
                    >
                      {variant === 'triangle-outline' && (
                        <polygon points="50,3 97,97 3,97" vectorEffect="non-scaling-stroke" />
                      )}
                      {variant === 'diamond-outline' && (
                        <polygon points="50,3 97,50 50,97 3,50" vectorEffect="non-scaling-stroke" />
                      )}
                      {variant === 'hexagon-outline' && (
                        <polygon points="25,5 75,5 98,50 75,95 25,95 2,50" vectorEffect="non-scaling-stroke" />
                      )}
                      {variant === 'arch-outline' && (
                        <path
                          d="M 2,98 L 2,46 A 48,44 0 0 1 98,46 L 98,98 Z"
                          vectorEffect="non-scaling-stroke"
                        />
                      )}
                      {variant === 'corner-frame' && (
                        <>
                          <path d="M 2,20 L 2,2 L 20,2" vectorEffect="non-scaling-stroke" />
                          <path d="M 80,2 L 98,2 L 98,20" vectorEffect="non-scaling-stroke" />
                          <path d="M 98,80 L 98,98 L 80,98" vectorEffect="non-scaling-stroke" />
                          <path d="M 20,98 L 2,98 L 2,80" vectorEffect="non-scaling-stroke" />
                        </>
                      )}
                    </svg>
                  );
                }

                // Hollow / border-only box shapes (transparent fill, crisp CSS border)
                const isBoxOutline =
                  variant === 'rect-outline' ||
                  variant === 'square-outline' ||
                  variant === 'rounded-outline' ||
                  variant === 'pill-outline' ||
                  variant === 'double-frame';

                if (isBoxOutline) {
                  const outlineRadius =
                    variant === 'pill-outline'
                      ? '999px'
                      : variant === 'rounded-outline'
                        ? radius ?? '2.2cqw'
                        : variant === 'double-frame'
                          ? radius ?? '0px'
                          : '0px';
                  return (
                    <div
                      className="h-full w-full"
                      style={{
                        backgroundColor: 'transparent',
                        borderRadius: outlineRadius,
                        border: `${strokePx}px solid ${strokeColor}`,
                        outline:
                          variant === 'double-frame'
                            ? `${Math.max(1, Math.round(strokePx * 0.6))}px solid ${strokeColor}`
                            : undefined,
                        outlineOffset: variant === 'double-frame' ? `-${Math.max(6, strokePx * 2.2)}px` : undefined,
                        backdropFilter: layer.style.backdropBlurPx
                          ? `blur(${layer.style.backdropBlurPx}px)`
                          : undefined,
                      }}
                    />
                  );
                }

                // Solid shapes
                const clipPaths: Partial<Record<string, string>> = {
                  diamond: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
                  triangle: 'polygon(50% 0%, 100% 100%, 0% 100%)',
                  pentagon: 'polygon(50% 2%, 98% 38%, 80% 96%, 20% 96%, 2% 38%)',
                  hexagon: 'polygon(25% 4%, 75% 4%, 100% 50%, 75% 96%, 25% 96%, 0% 50%)',
                  octagon: 'polygon(30% 2%, 70% 2%, 98% 30%, 98% 70%, 70% 98%, 30% 98%, 2% 70%, 2% 30%)',
                  star: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
                  cross: 'polygon(34% 0%, 66% 0%, 66% 34%, 100% 34%, 100% 66%, 66% 66%, 66% 100%, 34% 100%, 34% 66%, 0% 66%, 0% 34%, 34% 34%)',
                  ribbon: 'polygon(0% 0%, 100% 0%, 93% 50%, 100% 100%, 0% 100%, 7% 50%)',
                };
                const clip = clipPaths[variant];
                return (
                  <div
                    className="h-full w-full"
                    style={{
                      ...cardBgStyle,
                      borderRadius:
                        variant === 'arch'
                          ? '50% 50% 0 0 / 45% 45% 0 0'
                          : variant === 'pill-frame'
                            ? '999px'
                            : variant === 'square'
                              ? '0px'
                              : clip
                                ? undefined
                                : radius ?? '2.2cqw',
                      clipPath: clip,
                      border:
                        !clip && borderW > 0
                          ? `${borderW}px solid ${layer.style.borderColor ?? 'rgba(255,255,255,0.2)'}`
                          : 'none',
                      backdropFilter: layer.style.backdropBlurPx
                        ? `blur(${layer.style.backdropBlurPx}px)`
                        : undefined,
                      boxShadow: layer.style.boxShadow ? '0 16px 46px rgba(0,0,0,0.4)' : undefined,
                    }}
                  />
                );
              }

              case 'badge': {
                if (layer.badgeShape === 'orbital-seal') {
                  const sealMat = layer.badgeMaterial ?? 'metal-seal';
                  const sealBaseHex = layer.style.bgColor ?? '#b38938';
                  const sealTextColor = layer.style.color ?? '#fffbeb';
                  const sealCss = buildSealSurfaceCss(sealMat, sealBaseHex);
                  const spinDir = layer.badgeSpinDirection ?? 'cw';
                  const spinSec = Math.max(4, layer.badgeSpinSpeedSec ?? 22);
                  const rawLabel = (layer.text ?? 'AVISO ESPECIAL').trim() || 'AVISO ESPECIAL';
                  const ringText = `${rawLabel.toUpperCase()}  •  ${rawLabel.toUpperCase()}  •  `;
                  const pathId = `seal-orbit-${layer.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
                  return (
                    <div
                      className="relative flex h-full w-full items-center justify-center rounded-full"
                      style={sealCss.outer}
                    >
                      {/* Physical surface texture clipped inside medallion */}
                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
                        style={sealCss.texture}
                      />
                      {/* Specular top rim lighting */}
                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-[2%] rounded-full"
                        style={{
                          boxShadow:
                            'inset 0 2px 3px rgba(255,255,255,0.42), inset 0 -3px 6px rgba(0,0,0,0.48)',
                        }}
                      />
                      {/* Rotating curved text */}
                      <svg
                        viewBox="0 0 200 200"
                        className="studio-respect-reduced pointer-events-none absolute inset-0 h-full w-full"
                        style={
                          !disableAnimations && spinDir !== 'none'
                            ? {
                                animation: `${spinDir === 'ccw' ? 'studio-seal-spin-ccw' : 'studio-seal-spin-cw'} ${spinSec}s linear infinite`,
                                willChange: 'transform',
                              }
                            : undefined
                        }
                      >
                        <defs>
                          <path
                            id={pathId}
                            d="M 100, 100 m -71, 0 a 71,71 0 1,1 142,0 a 71,71 0 1,1 -142,0"
                          />
                        </defs>
                        <text
                          fill={sealTextColor}
                          fontSize="14"
                          fontWeight={layer.style.fontWeight ?? 700}
                          letterSpacing="2.4"
                          textLength="430"
                          lengthAdjust="spacing"
                          style={{
                            fontFamily: resolveStudioFontCss(layer.style.fontFamily ?? 'sans'),
                            filter: 'drop-shadow(0 1px 1px rgba(0,0,0,0.55))',
                          }}
                        >
                          <textPath href={`#${pathId}`} startOffset="0%">
                            {ringText}
                          </textPath>
                        </text>
                      </svg>
                      {/* Recessed embossed center plate */}
                      <div
                        className="relative z-10 flex h-[54%] w-[54%] items-center justify-center rounded-full px-1 text-center"
                        style={{
                          ...sealCss.innerPlate,
                          color: sealTextColor,
                          fontFamily: resolveStudioFontCss(layer.style.fontFamily ?? 'classic'),
                          fontSize: `${(layer.style.fontSizeCqw ?? (isVertical ? 2.8 : 1.35)).toFixed(2)}cqw`,
                          fontWeight: 800,
                          letterSpacing: '0.08em',
                          textShadow: '0 2px 4px rgba(0,0,0,0.6)',
                          lineHeight: 1.05,
                        }}
                      >
                        {layer.badgeCenterText ? (
                          <span className="line-clamp-2 uppercase">{layer.badgeCenterText}</span>
                        ) : (
                          <span className="text-[1.4em] leading-none">✦</span>
                        )}
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    className="flex h-full w-full items-center px-[1.4cqw]"
                    style={{
                      justifyContent:
                        layer.style.textAlign === 'left'
                          ? 'flex-start'
                          : layer.style.textAlign === 'right'
                            ? 'flex-end'
                            : 'center',
                      fontFamily: resolveStudioFontCss(layer.style.fontFamily ?? 'sans'),
                      fontSize: `${(layer.style.fontSizeCqw ?? (isVertical ? 3 : 1.4)).toFixed(2)}cqw`,
                      fontWeight: layer.style.fontWeight ?? 700,
                      textTransform: layer.style.uppercase ? 'uppercase' : 'none',
                      letterSpacing: `${layer.style.letterSpacingEm ?? 0.2}em`,
                      backgroundColor: hasBg
                        ? hexToRgba(layer.style.bgColor ?? '#1d4ed8', layer.style.bgOpacity ?? 0.24)
                        : 'transparent',
                      border:
                        borderW > 0
                          ? `${borderW}px solid ${layer.style.borderColor ?? 'rgba(255,255,255,0.35)'}`
                          : 'none',
                      borderRadius: radius ?? '999px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {editingLayerId === layer.id && onFinishInlineEdit ? (
                      <InlineLayerEditor
                        value={
                          inlineDraft?.layerId === layer.id
                            ? inlineDraft.text
                            : layer.text ?? ''
                        }
                        singleLine
                        textareaRef={inlineTextareaRef}
                        style={{
                          fontFamily: resolveStudioFontCss(layer.style.fontFamily ?? 'sans'),
                          fontSize: `${(layer.style.fontSizeCqw ?? (isVertical ? 3 : 1.4)).toFixed(2)}cqw`,
                          fontWeight: layer.style.fontWeight ?? 700,
                          textTransform: layer.style.uppercase ? 'uppercase' : 'none',
                          letterSpacing: `${layer.style.letterSpacingEm ?? 0.2}em`,
                          textAlign: layer.style.textAlign ?? 'center',
                          color: layer.style.color ?? '#bfdbfe',
                          lineHeight: 1.4,
                        }}
                        onChange={(nextText) => {
                          setInlineDraft({ layerId: layer.id, text: nextText, singleLine: true });
                          inlineDraftRef.current = { layerId: layer.id, text: nextText };
                        }}
                        onBlur={handleInlineBlur}
                        onCommit={commitInlineEdit}
                        onCancel={cancelInlineEdit}
                      />
                    ) : (
                      <span
                        className="truncate"
                        style={{
                          ...buildTextInnerStyle({ ...layer.style, color: layer.style.color ?? '#bfdbfe' }),
                          width: 'auto',
                        }}
                      >
                        {layer.text ?? ''}
                      </span>
                    )}
                  </div>
                );
              }

              case 'text': {
                const curveVal = layer.style.textCurve ?? 0;
                const isCurved =
                  (layer.style.textCurveMode === 'circle' || Math.abs(curveVal) >= 2) &&
                  editingLayerId !== layer.id;
                const hasExplicitNewline = Boolean(layer.text?.includes('\n'));
                const keepPsdFlow = Boolean(layer.psdOriginSnapshot);
                return (
                  <div
                    className="flex h-full w-full flex-col justify-center overflow-visible"
                    style={{
                      fontFamily: resolveStudioFontCss(layer.style.fontFamily ?? 'sans'),
                      fontSize: `${(layer.style.fontSizeCqw ?? (isVertical ? 5.6 : 2.8)).toFixed(2)}cqw`,
                      fontWeight: layer.style.fontWeight ?? 700,
                      fontStyle: layer.style.italic ? 'italic' : 'normal',
                      textTransform:
                        editingLayerId !== layer.id && hasTextAccentRuns(layer.style)
                          ? 'none'
                          : layer.style.uppercase
                            ? 'uppercase'
                            : 'none',
                      letterSpacing: layer.style.letterSpacingEm
                        ? `${layer.style.letterSpacingEm}em`
                        : undefined,
                      wordSpacing: layer.style.wordSpacingEm
                        ? `${layer.style.wordSpacingEm}em`
                        : undefined,
                      lineHeight: layer.style.lineHeight ?? 1.18,
                      textAlign: layer.style.textAlign ?? 'center',
                      backgroundColor: hasBg
                        ? hexToRgba(layer.style.bgColor ?? '#0f172a', layer.style.bgOpacity ?? 0.5)
                        : 'transparent',
                      borderRadius: radius,
                      border:
                        borderW > 0
                          ? `${borderW}px solid ${layer.style.borderColor ?? 'rgba(255,255,255,0.2)'}`
                          : undefined,
                      padding: layer.style.paddingCqw ? `${layer.style.paddingCqw}cqw` : undefined,
                      whiteSpace: layer.style.noWrap ? 'nowrap' : 'pre-wrap',
                      textWrap:
                        layer.style.noWrap || hasExplicitNewline || keepPsdFlow
                          ? undefined
                          : 'balance',
                    }}
                  >
                    {editingLayerId === layer.id && onFinishInlineEdit ? (
                      <InlineLayerEditor
                        value={
                          inlineDraft?.layerId === layer.id
                            ? inlineDraft.text
                            : layer.text ?? ''
                        }
                        singleLine={false}
                        noWrap={Boolean(layer.style.noWrap)}
                        textareaRef={inlineTextareaRef}
                        style={{
                          fontFamily: resolveStudioFontCss(layer.style.fontFamily ?? 'sans'),
                          fontSize: `${(layer.style.fontSizeCqw ?? (isVertical ? 5.6 : 2.8)).toFixed(2)}cqw`,
                          fontWeight: layer.style.fontWeight ?? 700,
                          fontStyle: layer.style.italic ? 'italic' : 'normal',
                          textTransform: layer.style.uppercase ? 'uppercase' : 'none',
                          letterSpacing: layer.style.letterSpacingEm
                            ? `${layer.style.letterSpacingEm}em`
                            : undefined,
                          wordSpacing: layer.style.wordSpacingEm
                            ? `${layer.style.wordSpacingEm}em`
                            : undefined,
                          lineHeight: layer.style.lineHeight ?? 1.18,
                          textAlign: layer.style.textAlign ?? 'center',
                          color:
                            layer.style.color && layer.style.color !== 'transparent'
                              ? layer.style.color
                              : layer.style.textGradient?.[0] ?? '#ffffff',
                        }}
                        onChange={(nextText) => {
                          setInlineDraft({ layerId: layer.id, text: nextText, singleLine: false });
                          inlineDraftRef.current = { layerId: layer.id, text: nextText };
                        }}
                        onBlur={handleInlineBlur}
                        onCommit={commitInlineEdit}
                        onCancel={cancelInlineEdit}
                      />
                    ) : isCurved ? (
                      <StudioCurvedText layer={layer} isVertical={isVertical} artRatio={artRatio} />
                    ) : !hasTextAccentRuns(layer.style) && layer.style.textBlockJustify && (layer.text ?? '').includes('\n') ? (
                      <StudioBlockJustifiedText layer={layer} isVertical={isVertical} />
                    ) : (
                      <div className="overflow-visible" style={{ paddingTop: '0.08em' }}>
                        <StudioRichTextSpan text={layer.text ?? ''} style={layer.style} />
                      </div>
                    )}
                  </div>
                );
              }

              case 'image':
              case 'video':
                return <StudioMediaLayer layer={layer} isPreview={isPreview} />;

              case 'logo':
                return (
                  <StudioLogoLayer
                    churchLogoId={churchLogoId}
                    churchName={churchName}
                    layer={layer}
                  />
                );

              case 'pix-qr':
                return (
                  <StudioPixQrLayer
                    layer={layer}
                    pixConfig={pixConfig}
                    isVertical={isVertical}
                  />
                );

              case 'instagram-qr':
                return (
                  <StudioInstagramQrLayer
                    layer={layer}
                    instagramConfig={instagramConfig}
                    isVertical={isVertical}
                  />
                );

              case 'countdown':
                return (
                  <StudioCountdownLayer
                    layer={layer}
                    startedAt={effectiveCountdownStart}
                    disableAnimations={disableAnimations}
                  />
                );

              case 'agenda': {
                const items = layer.agendaItems ?? [];
                const fs = layer.style.fontSizeCqw ?? (isVertical ? 3.4 : 1.7);
                return (
                  <div
                    className="flex h-full w-full flex-col justify-center overflow-hidden p-[2.6cqw]"
                    style={{
                      backgroundColor: hexToRgba(
                        layer.style.bgColor ?? '#0f172a',
                        layer.style.bgOpacity ?? 0.48
                      ),
                      backdropFilter: layer.style.backdropBlurPx
                        ? `blur(${layer.style.backdropBlurPx}px)`
                        : undefined,
                      borderRadius: radius ?? '2.2cqw',
                      border:
                        borderW > 0
                          ? `${borderW}px solid ${layer.style.borderColor ?? 'rgba(255,255,255,0.22)'}`
                          : 'none',
                      boxShadow: layer.style.boxShadow ? '0 16px 46px rgba(0,0,0,0.32)' : undefined,
                      fontFamily: resolveStudioFontCss(layer.style.fontFamily ?? 'sans'),
                      color: layer.style.color ?? '#ffffff',
                    }}
                  >
                    {layer.agendaTitle && (
                      <div
                        className="mb-[1.8cqw] font-bold uppercase tracking-[0.2em] opacity-80"
                        style={{
                          fontSize: `${(fs * 0.72).toFixed(2)}cqw`,
                          color: layer.style.accentColor ?? '#93c5fd',
                        }}
                      >
                        {layer.agendaTitle}
                      </div>
                    )}
                    <div className="flex flex-col gap-[1.3cqw]">
                      {items.map((row) => (
                        <div
                          key={row.id}
                          className="flex items-baseline gap-[2cqw] border-b border-current/15 pb-[1.1cqw] last:border-b-0 last:pb-0"
                        >
                          <span
                            className="shrink-0 font-mono font-bold tabular-nums"
                            style={{
                              fontSize: `${(fs * 0.94).toFixed(2)}cqw`,
                              color: layer.style.accentColor ?? '#93c5fd',
                              minWidth: isVertical ? '22%' : '20%',
                            }}
                          >
                            {row.time}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div
                              className="truncate font-bold"
                              style={{ fontSize: `${(fs * 1.12).toFixed(2)}cqw`, lineHeight: 1.2 }}
                            >
                              {row.label}
                            </div>
                            {row.detail && (
                              <div
                                className="truncate opacity-75"
                                style={{ fontSize: `${(fs * 0.8).toFixed(2)}cqw`, lineHeight: 1.25 }}
                              >
                                {row.detail}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              }

              case 'ticker': {
                const rawText = (layer.text ?? '').trim() || 'AVISO  •  SEJAM BEM-VINDOS';
                const sep = (layer.tickerSeparator ?? '•').trim() || '•';
                const unit = `${rawText}    ${sep}    `;
                const repeats = Math.max(2, Math.min(8, Math.ceil(90 / Math.max(8, rawText.length + 4))));
                const chunk = unit.repeat(repeats);
                const speed = Math.max(6, layer.tickerSpeedSec ?? 22);
                const dir =
                  layer.tickerDirection === 'right' ? 'studio-ticker-right' : 'studio-ticker-left';
                const material = layer.tickerMaterial ?? 'satin';
                const bgHex = layer.style.bgColor ?? '#9f1239';
                const bgOp = layer.style.bgOpacity ?? 0.96;
                const castShadow = layer.tickerCastShadow ?? 0.65;
                const surface = buildRibbonSurfaceCss(material, bgHex, bgOp, castShadow);
                const entrance = layer.tickerEntrance ?? 'none';
                const entranceAnim =
                  !disableAnimations && entrance !== 'none'
                    ? `${
                        entrance === 'sweep-right'
                          ? 'studio-ribbon-sweep-right'
                          : entrance === 'cross-over'
                            ? 'studio-ribbon-cross-over'
                            : 'studio-ribbon-sweep-left'
                      } 820ms cubic-bezier(0.18, 0.88, 0.24, 1) both`
                    : undefined;
                const isScrolling = !disableAnimations && !layer.tickerPaused;
                const leadLabel = layer.tickerLeadLabel?.trim() ?? '';

                return (
                  <div
                    className="studio-respect-reduced relative flex h-full w-full items-center overflow-hidden"
                    style={{
                      ...surface.container,
                      color: layer.style.color ?? '#ffffff',
                      fontFamily: resolveStudioFontCss(layer.style.fontFamily ?? 'sans'),
                      fontSize: `${(layer.style.fontSizeCqw ?? (isVertical ? 3.1 : 1.5)).toFixed(2)}cqw`,
                      fontWeight: layer.style.fontWeight ?? 700,
                      textTransform: layer.style.uppercase !== false ? 'uppercase' : 'none',
                      letterSpacing: `${layer.style.letterSpacingEm ?? 0.14}em`,
                      animation: entranceAnim,
                    }}
                  >
                    {/* Neutral material weave / brushed metal overlay tinted by bgColor */}
                    {surface.textureOverlay && (
                      <div
                        aria-hidden
                        className="pointer-events-none absolute inset-0"
                        style={surface.textureOverlay}
                      />
                    )}
                    {/* Physical beveled top highlight & bottom edge */}
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-x-0 top-0 h-[1.8px]"
                      style={surface.topBevel}
                    />
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px]"
                      style={surface.bottomBevel}
                    />
                    {/* Optional moving specular sheen across the ribbon */}
                    {layer.tickerSheen && !disableAnimations && (
                      <div
                        aria-hidden
                        className="studio-respect-reduced pointer-events-none absolute inset-y-0 left-0 w-[26%]"
                        style={{
                          background:
                            'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.28) 50%, rgba(255,255,255,0) 100%)',
                          animation: 'studio-ribbon-sheen 6.5s ease-in-out infinite',
                          willChange: 'transform, opacity',
                        }}
                      />
                    )}
                    {/* Optional fixed lead tag (broadcast / alert style) */}
                    {leadLabel && (
                      <div
                        className="relative z-20 flex h-full shrink-0 items-center px-[2.1cqw] font-extrabold"
                        style={{
                          backgroundImage: `linear-gradient(180deg, ${shadeHex(layer.tickerLeadBgColor ?? '#f8f5ee', 0.08)} 0%, ${layer.tickerLeadBgColor ?? '#f8f5ee'} 60%, ${shadeHex(layer.tickerLeadBgColor ?? '#f8f5ee', -0.14)} 100%)`,
                          color: layer.tickerLeadTextColor ?? '#7f1d1d',
                          boxShadow: '10px 0 24px rgba(0,0,0,0.48), inset -1px 0 0 rgba(255,255,255,0.35)',
                          letterSpacing: '0.16em',
                          textShadow: '0 1px 0 rgba(255,255,255,0.25)',
                        }}
                      >
                        {leadLabel}
                      </div>
                    )}
                    {/* Marquee text rail */}
                    <div className="relative z-10 flex min-w-0 flex-1 items-center overflow-hidden">
                      <div
                        className="studio-respect-reduced flex shrink-0 whitespace-nowrap"
                        style={{
                          textShadow: '0 1px 3px rgba(0,0,0,0.48)',
                          ...(isScrolling
                            ? {
                                animation: `${dir} ${speed}s linear infinite`,
                                willChange: 'transform',
                              }
                            : {}),
                        }}
                      >
                        <span className="pr-[4cqw]">{chunk}</span>
                        <span className="pr-[4cqw]">{chunk}</span>
                      </div>
                    </div>
                  </div>
                );
              }

              case 'effect':
                return <StudioEffectLayer layer={layer} />;
            }
          };

          const transformParts: string[] = [];
          if (layer.rotation) transformParts.push(`rotate(${layer.rotation}deg)`);
          if (layer.flipX || layer.flipY) {
            transformParts.push(`scale(${layer.flipX ? -1 : 1}, ${layer.flipY ? -1 : 1})`);
          }
          const isEditingThis = editingLayerId === layer.id;
          const isSelectedThis = Boolean(selectedLayerIds?.includes(layer.id));
          const isPassthrough =
            layer.locked || (!isSelectedThis && isCanvasPassthroughOverlay(layer));

          return (
            <div
              key={`${layer.id}-${replayKey}`}
              data-layer-id={layer.id}
              className="studio-respect-reduced"
              style={{
                position: 'absolute',
                left: `${layer.x}%`,
                top: `${layer.y}%`,
                width: `${layer.width}%`,
                height: `${layer.height}%`,
                opacity: layer.opacity,
                transform: transformParts.length ? transformParts.join(' ') : undefined,
                zIndex: isEditingThis ? 999 : layer.zIndex,
                mixBlendMode: isEditingThis ? 'normal' : layer.style.blendMode ?? 'normal',
                overflow: isEditingThis ? 'visible' : undefined,
                filter: isEditingThis ? undefined : layerFilter,
                pointerEvents:
                  (isPreview && !renderLayerOverlay && !isEditingThis) || isPassthrough
                    ? 'none'
                    : undefined,
              }}
            >
              <div className="studio-respect-reduced h-full w-full" style={entranceStyle}>
                <div className="studio-respect-reduced h-full w-full" style={loopStyle}>
                  {renderContent()}
                </div>
              </div>
              {renderLayerOverlay && !isEditingThis && !isPassthrough
                ? renderLayerOverlay(layer)
                : null}
            </div>
          );
        })}
      </div>

      {/* Foreground Atmosphere / Smoke / Embers above portraits */}
      {bg.frontEffect && bg.frontEffect !== 'none' && (
        <div className="pointer-events-none absolute inset-0 z-[450] overflow-hidden">
          {bg.frontEffect === 'stage-smoke' ? (
            <div
              className="absolute inset-x-[-8%] bottom-[-6%] h-[42%]"
              style={{
                opacity: Math.max(0, Math.min(1, bg.frontEffectIntensity ?? 0.72)),
                background: `radial-gradient(ellipse 65% 60% at 24% 88%, ${hexToRgba(bg.frontEffectColor ?? '#e2e8f0', 0.46)} 0%, transparent 72%), radial-gradient(ellipse 65% 60% at 76% 88%, ${hexToRgba(bg.frontEffectColor ?? '#e2e8f0', 0.42)} 0%, transparent 72%), linear-gradient(to top, ${hexToRgba(bg.frontEffectColor ?? '#0f172a', 0.55)} 0%, transparent 100%)`,
                filter: 'blur(18px)',
                mixBlendMode: 'screen',
              }}
            />
          ) : (
            <StudioAtmosphereOverlay
              effect={bg.frontEffect}
              color={bg.frontEffectColor}
              intensity={bg.frontEffectIntensity ?? 0.7}
              motionSpeed={bg.motionSpeed}
              disableAnimations={freezeBackground}
            />
          )}
        </div>
      )}

      {/* Global Cinematic Post-Processing Sandwich (ABOVE ALL TEXT, pointer-events: none) */}
      {(() => {
        const hasAtmosphereFx = Boolean(
          bg.smokeFrontColor || bg.frontFlareColor || typeof bg.atmosphereIntensity === 'number'
        );
        const hasCinemaPost = Boolean(bg.colorGradingColors || hasAtmosphereFx);
        const atmo = Math.max(0, Math.min(1, bg.atmosphereIntensity ?? (hasCinemaPost ? 0.78 : 0)));
        if (!hasCinemaPost || atmo <= 0.005) return null;
        const smokeColor = bg.smokeFrontColor ?? bg.colorGradingColors?.[0] ?? '#e2e8f0';
        const flareColor = bg.frontFlareColor ?? bg.colorGradingColors?.[0] ?? '#ffb700';
        const gradeA = bg.colorGradingColors?.[0] ?? flareColor;
        const gradeB = bg.colorGradingColors?.[1] ?? '#0a0a0c';
        const smokeUrlFrontL = hasAtmosphereFx ? getOrganicSmokeDataUrl(smokeColor, 307) : null;
        const smokeUrlFrontR = hasAtmosphereFx ? getOrganicSmokeDataUrl(smokeColor, 409) : null;
        const dofSparks = hasAtmosphereFx ? CINEMA_SPARKS.filter((_, idx) => idx % 3 === 0) : [];

        return (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[460] overflow-hidden">
            {/* 1. Subtle organic fBm smoke hugging bottom & side edges of the headline */}
            {hasAtmosphereFx && smokeUrlFrontL && (
              <div
                className="pointer-events-none absolute inset-x-[-18%] bottom-[-8%] h-[58%]"
                style={{
                  backgroundImage: `url("${smokeUrlFrontL}")`,
                  backgroundRepeat: 'no-repeat',
                  backgroundSize: '92% 108%',
                  backgroundPosition: '6% 96%',
                  opacity: Number((0.24 * atmo).toFixed(3)),
                  mixBlendMode: 'screen',
                }}
              />
            )}
            {smokeUrlFrontR && (
              <div
                className="pointer-events-none absolute inset-x-[-18%] bottom-[-6%] h-[54%]"
                style={{
                  backgroundImage: `url("${smokeUrlFrontR}")`,
                  backgroundRepeat: 'no-repeat',
                  backgroundSize: '88% 106%',
                  backgroundPosition: '94% 94%',
                  opacity: Number((0.21 * atmo).toFixed(3)),
                  mixBlendMode: 'screen',
                  transform: 'scaleX(-1)',
                }}
              />
            )}

            {/* 2. Lateral Light Leaks invading corners above text */}
            {hasAtmosphereFx && (
              <>
                <div
                  className="pointer-events-none absolute -left-[22%] bottom-[4%] h-[54%] w-[56%] rounded-full"
                  style={{
                    background: `radial-gradient(circle at 50% 50%, rgba(255,238,200,0.42) 0%, ${hexToRgba(flareColor, 0.72)} 30%, transparent 72%)`,
                    filter: 'blur(38px)',
                    opacity: Number((0.36 * atmo).toFixed(3)),
                    mixBlendMode: 'screen',
                  }}
                />
                <div
                  className="pointer-events-none absolute -right-[24%] top-[18%] h-[56%] w-[54%] rounded-full"
                  style={{
                    background: `radial-gradient(circle at 50% 50%, rgba(255,244,224,0.34) 0%, ${hexToRgba(flareColor, 0.60)} 32%, transparent 74%)`,
                    filter: 'blur(42px)',
                    opacity: Number((0.28 * atmo).toFixed(3)),
                    mixBlendMode: 'screen',
                  }}
                />

                {/* 3. ~30% Foreground Out-of-Focus Sparks (DoF) */}
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{ opacity: Number((0.66 * atmo).toFixed(3)), mixBlendMode: 'screen' }}
                >
                  {dofSparks.map((s, idx) => (
                    <span
                      key={`dof-${idx}`}
                      className="pointer-events-none absolute rounded-full"
                      style={{
                        left: `${s.x * 100}%`,
                        top: `${s.y * 100}%`,
                        width: `${Math.round(s.w * 1.95)}px`,
                        height: `${Math.round(s.h * 1.95)}px`,
                        transform: `translate(-50%, -50%) rotate(${s.rot}deg)`,
                        background: `radial-gradient(ellipse, #fff9e6 0%, ${flareColor} 58%, transparent 100%)`,
                        filter: 'blur(2.2px)',
                        opacity: Math.min(1, s.alpha * 0.92),
                      }}
                    />
                  ))}
                </div>
              </>
            )}

            {/* 4. Unified Soft-Light Color Grading tying photo, bg & type together */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `linear-gradient(155deg, ${gradeA} 0%, transparent 48%, ${gradeB} 100%)`,
                opacity: Number(((hasAtmosphereFx ? 0.14 : 0.26) * atmo).toFixed(3)),
                mixBlendMode: 'soft-light',
              }}
            />
          </div>
        );
      })()}

      {/* Full-Art Unifying Cinematic Film Grain Pass (128x128 offscreen canvas tile, ABOVE text) */}
      {(bg.textureId === 'film-grain' || bg.textureId === 'analog-noise') && (() => {
        const grainUrl = getFilmGrainTileDataUrl();
        if (!grainUrl) return null;
        return (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[470]"
            style={{
              backgroundImage: `url("${grainUrl}")`,
              backgroundRepeat: 'repeat',
              backgroundSize: '128px 128px',
              opacity: bg.textureId === 'film-grain' ? 0.08 : 0.068,
              mixBlendMode: 'overlay',
            }}
          />
        );
      })()}

      {stageOverlay ? (
        <div className="pointer-events-none absolute inset-0 z-[500]">{stageOverlay}</div>
      ) : null}

      {/* Unrotated, canvas-clamped Concluir / Cancelar toolbar for inline text editing */}
      {editingLayerObj && onFinishInlineEdit && (() => {
        const clampedCenterX = Math.max(
          26,
          Math.min(74, editingLayerObj.x + editingLayerObj.width / 2)
        );
        const layerBottom = editingLayerObj.y + editingLayerObj.height;
        const nearTop = editingLayerObj.y < 14;
        const spansFullHeight = nearTop && layerBottom > 86;
        const topPct = spansFullHeight
          ? 2.5
          : nearTop
            ? Math.min(89, layerBottom + 2)
            : Math.max(2.5, editingLayerObj.y - 2);
        const translateY = spansFullHeight || nearTop ? '0%' : '-100%';

        return (
          <div
            className="pointer-events-auto absolute z-[1100] flex max-w-[calc(100%-16px)] items-center gap-1 rounded-2xl border border-white/20 bg-zinc-950/95 p-1 shadow-2xl backdrop-blur-md"
            style={{
              left: `${clampedCenterX}%`,
              top: `${topPct}%`,
              transform: `translate(-50%, ${translateY})`,
            }}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                inlineActionRef.current = 'commit';
                clearInlineBlurTimer();
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                inlineActionRef.current = 'commit';
                clearInlineBlurTimer();
              }}
              onClick={commitInlineEdit}
              className="flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-500 active:scale-[0.97]"
            >
              <Check className="h-4 w-4" />
              <span>Concluir</span>
            </button>
            <button
              type="button"
              aria-label="Cancelar edição"
              onPointerDown={(e) => {
                e.stopPropagation();
                inlineActionRef.current = 'cancel';
                clearInlineBlurTimer();
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                inlineActionRef.current = 'cancel';
                clearInlineBlurTimer();
              }}
              onClick={cancelInlineEdit}
              className="flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-white/15 bg-white/8 px-3 text-xs font-medium text-white/90 hover:bg-white/15 active:scale-[0.97]"
            >
              <X className="h-4 w-4" />
              <span>Cancelar</span>
            </button>
          </div>
        );
      })()}

      {snapGuides && snapGuides.length > 0 ? (
        <div className="pointer-events-none absolute inset-0 z-[520] overflow-hidden">
          {snapGuides.map((guide) => {
            if (guide.origin === 'spacing' && guide.gapSpan) {
              const { from, to, crossPos, distanceLabel } = guide.gapSpan;
              const start = Math.min(from, to);
              const size = Math.max(0.5, Math.abs(to - from));
              if (guide.axis === 'x') {
                return (
                  <div
                    key={guide.id}
                    className="pointer-events-none absolute flex items-center justify-center"
                    style={{
                      left: `${start}%`,
                      width: `${size}%`,
                      top: `${crossPos}%`,
                      height: '12px',
                      transform: 'translateY(-50%)',
                    }}
                  >
                    <div className="h-[1.5px] w-full bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]" />
                    <span className="absolute -top-4 rounded bg-amber-500 px-1 py-0.5 font-mono text-[9px] font-semibold tabular-nums text-zinc-950 shadow">
                      {distanceLabel}
                    </span>
                  </div>
                );
              }
              return (
                <div
                  key={guide.id}
                  className="pointer-events-none absolute flex items-center justify-center"
                  style={{
                    top: `${start}%`,
                    height: `${size}%`,
                    left: `${crossPos}%`,
                    width: '12px',
                    transform: 'translateX(-50%)',
                  }}
                >
                  <div className="h-full w-[1.5px] bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.8)]" />
                  <span className="absolute left-3 rounded bg-amber-500 px-1 py-0.5 font-mono text-[9px] font-semibold tabular-nums text-zinc-950 shadow">
                    {distanceLabel}
                  </span>
                </div>
              );
            }

            const isThirds = guide.origin === 'thirds';
            const lineCls = isThirds
              ? 'bg-emerald-400/80'
              : 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]';
            const tagCls = isThirds
              ? 'bg-emerald-950/90 text-emerald-200 border-emerald-400/40'
              : 'bg-cyan-950/90 text-cyan-200 border-cyan-400/50';

            return guide.axis === 'x' ? (
              <div
                key={guide.id}
                className="pointer-events-none absolute bottom-0 top-0"
                style={{ left: `${guide.posPercent}%`, width: '1px' }}
              >
                <div
                  className={`h-full w-full ${lineCls}`}
                  style={isThirds ? { borderLeft: '1px dashed rgba(52,211,153,0.9)', background: 'transparent' } : undefined}
                />
                <span className={`absolute left-1 top-2 -translate-x-1/2 rounded border px-1.5 py-0.5 font-mono text-[9px] tabular-nums shadow ${tagCls}`}>
                  {guide.label ?? `${Math.round(guide.posPercent)}%`}
                </span>
              </div>
            ) : (
              <div
                key={guide.id}
                className="pointer-events-none absolute left-0 right-0"
                style={{ top: `${guide.posPercent}%`, height: '1px' }}
              >
                <div
                  className={`h-full w-full ${lineCls}`}
                  style={isThirds ? { borderTop: '1px dashed rgba(52,211,153,0.9)', background: 'transparent' } : undefined}
                />
                <span className={`absolute left-2 top-1 -translate-y-1/2 rounded border px-1.5 py-0.5 font-mono text-[9px] tabular-nums shadow ${tagCls}`}>
                  {guide.label ?? `${Math.round(guide.posPercent)}%`}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
