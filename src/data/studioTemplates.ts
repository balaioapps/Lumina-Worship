import {
  STUDIO_FX_VARIANT_META,
  type StudioArt,
  type StudioArtCategory,
  type StudioBackground,
  type StudioFormat,
  type StudioFxLayerVariant,
  type StudioLayer,
  type StudioLayerAnim,
  type StudioShapeVariant,
} from '../types/studio';
import { getStudioGraphicById } from './studioGraphics';
import { STUDIO_TEMPLATES_EXTRA } from './studioTemplatesExtra';
import { STUDIO_TEMPLATES_PACK } from './studioTemplatesPack';
import { STUDIO_TEMPLATES_REALISTIC } from './studioRealisticTemplates';

export type StudioTemplateTier = 'principal' | 'extra';

export interface StudioTemplateDef {
  id: string;
  name: string;
  description: string;
  category: StudioArtCategory;
  tier?: StudioTemplateTier;
  packSlug?: string;
  accentColor: string;
  previewBgCss: string;
  nativeFormat?: StudioFormat;
  previewImageUrl?: string;
  build: (format: StudioFormat) => StudioArt;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

const NO_ANIM: StudioLayerAnim = {
  entrance: 'fade',
  entranceDelayMs: 0,
  entranceDurationMs: 650,
  loop: 'none',
  loopDurationSec: 4,
};

function makeAnim(
  entrance: StudioLayerAnim['entrance'],
  delay = 0,
  loop: StudioLayerAnim['loop'] = 'none',
  loopDurationSec = 4.5,
  entranceDurationMs = 650
): StudioLayerAnim {
  return {
    entrance,
    entranceDelayMs: delay,
    entranceDurationMs,
    entranceEasing: 'smooth',
    loop,
    loopDurationSec,
  };
}

function makeCountdownArt(
  name: string,
  format: StudioFormat,
  accentColor: string,
  background: StudioBackground,
  layers: StudioLayer[],
  defaultDurationSec = 30
): StudioArt {
  const now = Date.now();
  return {
    id: makeId('art'),
    name,
    category: 'contagem',
    format,
    accentColor,
    background,
    layers: layers.map((l, idx) => ({ ...l, zIndex: idx + 1 })),
    defaultDurationSec,
    transition: 'fade',
    createdAt: now,
    updatedAt: now,
  };
}

function makeCountdownGraphic(
  name: string,
  graphicId: string,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  opacity = 0.9
): StudioLayer {
  return {
    id: makeId('ly'),
    name,
    kind: 'graphic',
    graphicId,
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity,
    zIndex: 1,
    visible: true,
    locked: false,
    style: {
      color,
      graphicFillMode: 'solid',
    },
    anim: makeAnim('fade', 40, 'none'),
  };
}

const STUDIO_TEMPLATES_COUNTDOWN: StudioTemplateDef[] = [
  {
    id: 'tpl-contagem-conferencia',
    name: 'Contagem Conferência LED',
    description: 'Cronômetro gigante de palco com neon ciano e cantoneiras futuristas.',
    category: 'contagem',
    tier: 'principal',
    accentColor: '#22d3ee',
    previewBgCss: 'linear-gradient(135deg, #030712 0%, #1e1b4b 55%, #0891b2 100%)',
    build: (format) => {
      const v = format === '9:16';
      return makeCountdownArt(
        'Contagem Conferência LED',
        format,
        '#22d3ee',
        {
          kind: 'mesh',
          themeId: 'cmg-cruz-azul-celestial',
          solidColor: '#020617',
          gradientColors: ['#020617', '#1e1b4b', '#0891b2'],
          gradientAngle: 135,
          gradientStyle: 'linear',
          gradientAnimated: true,
          meshColors: ['#020617', '#1e1b4b', '#0891b2', '#4c1d95'],
          patternId: 'pat-grid-fine',
          patternColor: '#22d3ee',
          patternOpacity: 0.12,
          patternScale: 1,
          overlayEffect: 'spotlight-duo',
          overlayColor: '#22d3ee',
          overlayIntensity: 0.65,
          textureId: 'none',
          textureOpacity: 0.2,
          vignetteStrength: 0.35,
          mediaId: null,
          scrimOpacity: 0.14,
          blurPx: 0,
          motionSpeed: 0.9,
        },
        [
          makeCountdownGraphic(
            'Cantoneiras',
            'frm-cantoneiras-hud',
            v ? 5 : 4,
            v ? 8 : 6,
            v ? 90 : 92,
            v ? 80 : 88,
            '#22d3ee',
            0.45
          ),
          {
            id: makeId('ly'),
            name: 'Selo',
            kind: 'badge',
            guidedRole: 'badge',
            x: v ? 18 : 32,
            y: v ? 24 : 18,
            width: v ? 64 : 36,
            height: v ? 4.2 : 6.4,
            rotation: 0,
            opacity: 1,
            zIndex: 2,
            visible: true,
            locked: false,
            text: 'PREPARE-SE · COMEÇANDO EM',
            style: {
              fontFamily: 'mono',
              fontSizeCqw: v ? 2.9 : 1.3,
              fontWeight: 700,
              uppercase: true,
              letterSpacingEm: 0.2,
              textAlign: 'center',
              color: '#a5f3fc',
              bgColor: '#06b6d4',
              bgOpacity: 0.2,
              borderColor: 'rgba(34,211,238,0.45)',
              borderWidth: 1,
              borderRadius: 999,
            },
            anim: makeAnim('fade', 0, 'pulse', 3),
          },
          {
            id: makeId('ly'),
            name: 'Relógio regressivo',
            kind: 'countdown',
            guidedRole: 'countdown',
            x: v ? 6 : 12,
            y: v ? 36 : 33,
            width: v ? 88 : 76,
            height: v ? 20 : 34,
            rotation: 0,
            opacity: 1,
            zIndex: 3,
            visible: true,
            locked: false,
            countdownMode: 'duration',
            countdownDurationSec: 300,
            countdownTargetTime: '19:30',
            countdownFinishText: 'VAMOS COMEÇAR!',
            style: {
              fontFamily: 'bebas',
              fontSizeCqw: v ? 20 : 14,
              fontWeight: 400,
              letterSpacingEm: 0.06,
              textAlign: 'center',
              color: '#ffffff',
              textGlowColor: '#22d3ee',
              textGlowSize: 28,
              textShadowStyle: 'neon',
            },
            anim: makeAnim('zoom', 100, 'breathe', 4.5),
          },
          {
            id: makeId('ly'),
            name: 'Letreiro',
            kind: 'ticker',
            guidedRole: 'ticker',
            x: 0,
            y: v ? 88 : 90,
            width: 100,
            height: v ? 5.5 : 10,
            rotation: 0,
            opacity: 1,
            zIndex: 4,
            visible: true,
            locked: false,
            text: 'SEJAM BEM-VINDOS  ·  COLOQUE O CELULAR NO SILENCIOSO  ·  PREPARE SEU CORAÇÃO',
            tickerSpeedSec: 22,
            tickerDirection: 'left',
            style: {
              fontFamily: 'montserrat',
              fontSizeCqw: v ? 2.9 : 1.35,
              fontWeight: 700,
              uppercase: true,
              letterSpacingEm: 0.18,
              color: '#020617',
              bgColor: '#22d3ee',
              bgOpacity: 0.94,
            },
            anim: makeAnim('fade', 0),
          },
        ],
        30
      );
    },
  },
  {
    id: 'tpl-contagem-dourada',
    name: 'Contagem Solene Ouro',
    description: 'Pré-culto elegante em dourado com halo central e poeira luminosa.',
    category: 'contagem',
    tier: 'principal',
    accentColor: '#fbbf24',
    previewBgCss: 'linear-gradient(135deg, #120a02 0%, #452406 55%, #92400e 100%)',
    build: (format) => {
      const v = format === '9:16';
      return makeCountdownArt(
        'Contagem Solene Ouro',
        format,
        '#fbbf24',
        {
          kind: 'mesh',
          themeId: 'cmg-cruz-azul-celestial',
          solidColor: '#120a02',
          gradientColors: ['#120a02', '#452406', '#92400e'],
          gradientAngle: 135,
          gradientStyle: 'linear',
          gradientAnimated: true,
          meshColors: ['#120a02', '#452406', '#92400e', '#0c0803'],
          patternId: 'none',
          patternColor: '#ffffff',
          patternOpacity: 0.14,
          patternScale: 1,
          overlayEffect: 'gold-dust',
          overlayColor: '#fbbf24',
          overlayIntensity: 0.8,
          textureId: 'none',
          textureOpacity: 0.2,
          vignetteStrength: 0.48,
          mediaId: null,
          scrimOpacity: 0.14,
          blurPx: 0,
          motionSpeed: 0.9,
        },
        [
          makeCountdownGraphic(
            'Moldura',
            'frm-dupla-classica',
            v ? 5 : 4,
            v ? 8 : 6,
            v ? 90 : 92,
            v ? 82 : 88,
            '#fbbf24',
            0.35
          ),
          {
            id: makeId('ly'),
            name: 'Título',
            kind: 'text',
            guidedRole: 'headline',
            x: v ? 10 : 18,
            y: v ? 26 : 20,
            width: v ? 80 : 64,
            height: v ? 9 : 12,
            rotation: 0,
            opacity: 1,
            zIndex: 2,
            visible: true,
            locked: false,
            text: 'Nosso culto inicia em',
            style: {
              fontFamily: 'cormorant',
              italic: true,
              fontSizeCqw: v ? 7.2 : 3.6,
              fontWeight: 600,
              textAlign: 'center',
              color: '#fde68a',
            },
            anim: makeAnim('fade', 0),
          },
          {
            id: makeId('ly'),
            name: 'Relógio regressivo',
            kind: 'countdown',
            guidedRole: 'countdown',
            x: v ? 8 : 14,
            y: v ? 38 : 36,
            width: v ? 84 : 72,
            height: v ? 18 : 30,
            rotation: 0,
            opacity: 1,
            zIndex: 3,
            visible: true,
            locked: false,
            countdownMode: 'target-time',
            countdownDurationSec: 600,
            countdownTargetTime: '19:00',
            countdownFinishText: 'SEJAM BEM-VINDOS!',
            style: {
              fontFamily: 'classic',
              fontSizeCqw: v ? 15.5 : 10.5,
              fontWeight: 700,
              textAlign: 'center',
              color: '#fffbeb',
              textGradient: ['#ffffff', '#fde68a', '#f59e0b'],
              textGradientAngle: 180,
              textGlowColor: '#fbbf24',
              textGlowSize: 16,
            },
            anim: makeAnim('zoom', 140),
          },
          makeCountdownGraphic(
            'Divisor',
            'div-linha-cruz',
            v ? 24 : 30,
            v ? 60 : 70,
            v ? 52 : 40,
            v ? 4 : 6,
            '#fbbf24',
            0.8
          ),
        ],
        30
      );
    },
  },
];

export const STUDIO_TEMPLATES: StudioTemplateDef[] = [
  ...STUDIO_TEMPLATES_REALISTIC,
  ...STUDIO_TEMPLATES_PACK,
  ...STUDIO_TEMPLATES_COUNTDOWN,
  ...STUDIO_TEMPLATES_EXTRA,
];

export function isPrincipalTemplate(tpl: StudioTemplateDef): boolean {
  return tpl.tier !== 'extra';
}

export const STUDIO_PRINCIPAL_TEMPLATES: StudioTemplateDef[] = STUDIO_TEMPLATES.filter(isPrincipalTemplate);
export const STUDIO_EXTRA_TEMPLATES: StudioTemplateDef[] = STUDIO_TEMPLATES.filter(
  (tpl) => tpl.tier === 'extra'
);

export function createArtFromTemplate(
  templateId: string,
  format: StudioFormat
): StudioArt {
  const tpl = STUDIO_TEMPLATES.find((t) => t.id === templateId) ?? STUDIO_TEMPLATES[0];
  try {
    return tpl.build(format);
  } catch {
    const baseFormat: StudioFormat = format === '4:5' ? '9:16' : '16:9';
    const base = tpl.build(baseFormat);
    const adapted = convertArtFormat(base, format);
    return {
      ...adapted,
      id: base.id,
      name: base.name,
    };
  }
}

const FORMAT_FONT_SCALE: Record<StudioFormat, number> = {
  '16:9': 1,
  '1:1': 1.28,
  '4:5': 1.45,
  '9:16': 1.75,
};

const FORMAT_SAFE_BOUNDS: Record<
  StudioFormat,
  { minX: number; maxX: number; minY: number; maxY: number }
> = {
  '16:9': { minX: 5, maxX: 95, minY: 6, maxY: 94 },
  '1:1': { minX: 7, maxX: 93, minY: 7, maxY: 93 },
  '4:5': { minX: 7, maxX: 93, minY: 8, maxY: 92 },
  '9:16': { minX: 6, maxX: 90, minY: 12, maxY: 69 },
};

/**
 * Duplicates an art into any other aspect ratio (16:9, 9:16, 1:1, 4:5),
 * smartly reflowing coordinates and font sizes into safe margins so the user
 * only needs to polish details.
 */
export function convertArtFormat(art: StudioArt, targetFormat: StudioFormat): StudioArt {
  const now = Date.now();
  if (art.format === targetFormat) {
    return {
      ...art,
      id: makeId('art'),
      name: `${art.name} (cópia)`,
      layers: art.layers.map((layer) => ({ ...layer, id: makeId('ly') })),
      createdAt: now,
      updatedAt: now,
    };
  }

  const fromScale = FORMAT_FONT_SCALE[art.format] ?? 1;
  const toScale = FORMAT_FONT_SCALE[targetFormat] ?? 1;
  const ratioScale = toScale / fromScale;

  const srcBounds = FORMAT_SAFE_BOUNDS[art.format] ?? FORMAT_SAFE_BOUNDS['16:9'];
  const dstBounds = FORMAT_SAFE_BOUNDS[targetFormat] ?? FORMAT_SAFE_BOUNDS['16:9'];
  const srcW = Math.max(10, srcBounds.maxX - srcBounds.minX);
  const srcH = Math.max(10, srcBounds.maxY - srcBounds.minY);
  const dstW = dstBounds.maxX - dstBounds.minX;
  const dstH = dstBounds.maxY - dstBounds.minY;

  const isTargetPortrait = targetFormat === '9:16' || targetFormat === '4:5';
  const isSourcePortrait = art.format === '9:16' || art.format === '4:5';
  const crossOrientation = isTargetPortrait !== isSourcePortrait;
  const srcAspect =
    art.format === '16:9' ? 16 / 9 : art.format === '9:16' ? 9 / 16 : art.format === '4:5' ? 0.8 : 1;
  const dstAspect =
    targetFormat === '16:9' ? 16 / 9 : targetFormat === '9:16' ? 9 / 16 : targetFormat === '4:5' ? 0.8 : 1;
  const aspectFactor = dstAspect / srcAspect;

  const layers: StudioLayer[] = art.layers.map((layer) => {
    const nextFontSize = layer.style.fontSizeCqw
      ? Number(Math.max(1.0, Math.min(20, layer.style.fontSizeCqw * ratioScale)).toFixed(2))
      : undefined;

    if (layer.kind === 'ticker') {
      return {
        ...layer,
        id: makeId('ly'),
        x: 0,
        y: targetFormat === '9:16' ? 65 : targetFormat === '4:5' ? 91 : targetFormat === '1:1' ? 91 : 90,
        width: 100,
        height: targetFormat === '9:16' ? 4.5 : targetFormat === '16:9' ? 9.5 : 7,
        style: { ...layer.style, fontSizeCqw: nextFontSize },
      };
    }

    // Preserve full-bleed / nearly full-bleed decorative frames proportionally
    const isLargeFrame = layer.kind === 'shape' && layer.width >= 76 && layer.height >= 68;
    if (isLargeFrame) {
      return {
        ...layer,
        id: makeId('ly'),
        x: dstBounds.minX,
        y: dstBounds.minY,
        width: dstW,
        height: dstH,
        style: { ...layer.style, fontSizeCqw: nextFontSize },
      };
    }

    // Map relative center within safe zone
    const cxNorm = Math.max(0, Math.min(1, (layer.x + layer.width / 2 - srcBounds.minX) / srcW));
    const cyNorm = Math.max(0, Math.min(1, (layer.y + layer.height / 2 - srcBounds.minY) / srcH));

    // Preserve intrinsic visual aspect for square/circular/QR/graphic/logo elements
    const preserveVisualAspect =
      layer.kind === 'pix-qr' ||
      layer.kind === 'instagram-qr' ||
      layer.kind === 'logo' ||
      layer.kind === 'graphic' ||
      (layer.kind === 'shape' &&
        (layer.style.shapeVariant === 'circle' || layer.style.shapeVariant === 'ring'));

    let nextWidth = layer.width;
    let nextHeight = layer.height;

    if (preserveVisualAspect) {
      const targetScale = Math.min(1.18, Math.max(0.75, Math.sqrt(toScale / fromScale) * 0.96));
      nextWidth = Math.max(4, Math.min(dstW * 0.88, layer.width * targetScale));
      nextHeight = Math.max(4, Math.min(dstH * 0.82, layer.height * aspectFactor * targetScale));
      // If height got clamped, scale width down proportionally
      if (layer.height * aspectFactor * targetScale > dstH * 0.82) {
        const shrink = (dstH * 0.82) / (layer.height * aspectFactor * targetScale);
        nextWidth = Math.max(4, nextWidth * shrink);
      }
    } else if (layer.kind === 'shape' && layer.style.shapeVariant === 'line') {
      nextWidth = Math.max(6, Math.min(dstW, layer.width * (isTargetPortrait ? 1.1 : 0.9)));
      nextHeight = Math.max(0.25, Math.min(2, layer.height * (aspectFactor > 1 ? 1.1 : 0.85)));
    } else {
      const wScale = crossOrientation ? (isTargetPortrait ? 1.08 : 0.82) : targetFormat === '4:5' ? 0.98 : 0.96;
      const hScale = crossOrientation ? (isTargetPortrait ? 0.72 : 1.18) : targetFormat === '4:5' ? 1.12 : 1.0;
      nextWidth = Math.max(12, Math.min(dstW, layer.width * wScale));
      nextHeight = Math.max(4.5, Math.min(dstH * 0.9, layer.height * hScale));
    }

    const rawCenterX = dstBounds.minX + cxNorm * dstW;
    const rawCenterY = dstBounds.minY + cyNorm * dstH;
    const nextX = Math.max(dstBounds.minX, Math.min(dstBounds.maxX - nextWidth, rawCenterX - nextWidth / 2));
    const nextY = Math.max(dstBounds.minY, Math.min(dstBounds.maxY - nextHeight, rawCenterY - nextHeight / 2));

    const shouldCenter =
      crossOrientation &&
      isTargetPortrait &&
      (layer.kind === 'text' || layer.kind === 'badge') &&
      Math.abs(cxNorm - 0.5) < 0.22;

    return {
      ...layer,
      id: makeId('ly'),
      x: Number(nextX.toFixed(2)),
      y: Number(nextY.toFixed(2)),
      width: Number(nextWidth.toFixed(2)),
      height: Number(nextHeight.toFixed(2)),
      style: {
        ...layer.style,
        fontSizeCqw: nextFontSize,
        textAlign: shouldCenter ? 'center' : layer.style.textAlign,
      },
    };
  });

  return {
    ...art,
    id: makeId('art'),
    name: `${art.name} (${targetFormat})`,
    format: targetFormat,
    layers,
    createdAt: now,
    updatedAt: now,
  };
}

export function createDefaultLayer(
  kind: StudioLayer['kind'],
  format: StudioFormat,
  zIndex: number
): StudioLayer {
  const v = format === '9:16';
  const baseAnim = makeAnim('rise', 80, 'none');

  switch (kind) {
    case 'text':
      return {
        id: makeId('ly'),
        name: 'Novo texto',
        kind: 'text',
        x: v ? 12 : 22,
        y: v ? 42 : 40,
        width: v ? 76 : 56,
        height: v ? 12 : 16,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        text: 'Seu texto aqui',
        style: {
          fontFamily: 'sans',
          fontSizeCqw: v ? 6.4 : 3.4,
          fontWeight: 700,
          lineHeight: 1.15,
          textAlign: 'center',
          color: '#ffffff',
          textShadow: true,
        },
        anim: baseAnim,
      };
    case 'badge':
      return {
        id: makeId('ly'),
        name: 'Selo',
        kind: 'badge',
        x: v ? 24 : 36,
        y: v ? 26 : 24,
        width: v ? 52 : 28,
        height: v ? 4.4 : 6.6,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        text: 'DESTAQUE',
        style: {
          fontFamily: 'sans',
          fontSizeCqw: v ? 3.1 : 1.4,
          fontWeight: 700,
          uppercase: true,
          letterSpacingEm: 0.22,
          textAlign: 'center',
          color: '#bfdbfe',
          bgColor: '#2563eb',
          bgOpacity: 0.28,
          borderColor: 'rgba(147,197,253,0.45)',
          borderWidth: 1,
          borderRadius: 999,
        },
        anim: makeAnim('fade', 0, 'none'),
      };
    case 'shape':
      return {
        id: makeId('ly'),
        name: 'Cartão / Forma',
        kind: 'shape',
        x: v ? 12 : 24,
        y: v ? 32 : 26,
        width: v ? 76 : 52,
        height: v ? 28 : 44,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        style: {
          shapeVariant: 'rect',
          bgColor: '#0f172a',
          bgOpacity: 0.5,
          backdropBlurPx: 14,
          borderColor: 'rgba(255,255,255,0.2)',
          borderWidth: 1,
          borderRadius: 24,
        },
        anim: makeAnim('fade', 0, 'none'),
      };
    case 'graphic':
      return createGraphicLayer('chr-cruz-gloria', format, zIndex);
    case 'image':
      return {
        id: makeId('ly'),
        name: 'Imagem',
        kind: 'image',
        x: v ? 16 : 30,
        y: v ? 28 : 22,
        width: v ? 68 : 40,
        height: v ? 30 : 48,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        mediaId: null,
        mediaKind: 'image',
        style: {
          mediaFit: 'cover',
          borderRadius: 20,
          boxShadow: true,
        },
        anim: makeAnim('zoom', 100, 'none'),
      };
    case 'video':
      return {
        id: makeId('ly'),
        name: 'Vídeo em loop',
        kind: 'video',
        x: v ? 14 : 28,
        y: v ? 28 : 22,
        width: v ? 72 : 44,
        height: v ? 30 : 48,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        mediaId: null,
        mediaKind: 'video',
        style: {
          mediaFit: 'cover',
          borderRadius: 20,
          boxShadow: true,
        },
        anim: makeAnim('fade', 0, 'none'),
      };
    case 'pix-qr':
      return {
        id: makeId('ly'),
        name: 'PIX QR Code',
        kind: 'pix-qr',
        guidedRole: 'pix',
        x: v ? 18 : 60,
        y: v ? 34 : 18,
        width: v ? 64 : 30,
        height: v ? 36 : 64,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        pixUseGlobal: true,
        pixCaption: 'Aponte a câmera do app do banco',
        pixShowKeyText: true,
        style: {
          fontFamily: 'sans',
          fontSizeCqw: v ? 3.0 : 1.3,
          color: '#064e3b',
          bgColor: '#ffffff',
          bgOpacity: 0.98,
          borderColor: '#34d399',
          borderWidth: 2,
          borderRadius: 26,
          boxShadow: true,
        },
        anim: makeAnim('zoom', 140, 'none'),
      };
    case 'instagram-qr':
      return {
        id: makeId('ly'),
        name: 'Instagram QR',
        kind: 'instagram-qr',
        guidedRole: 'instagram',
        x: v ? 18 : 60,
        y: v ? 34 : 18,
        width: v ? 64 : 30,
        height: v ? 36 : 64,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        igUseGlobal: true,
        igCaption: 'Aponte a câmera do celular',
        style: {
          fontFamily: 'sans',
          fontSizeCqw: v ? 3.0 : 1.3,
          color: '#831843',
          bgColor: '#ffffff',
          bgOpacity: 0.98,
          borderColor: '#f472b6',
          borderWidth: 2,
          borderRadius: 26,
          boxShadow: true,
        },
        anim: makeAnim('pop', 140, 'none'),
      };
    case 'countdown':
      return {
        id: makeId('ly'),
        name: 'Contagem regressiva',
        kind: 'countdown',
        guidedRole: 'countdown',
        x: v ? 10 : 20,
        y: v ? 40 : 38,
        width: v ? 80 : 60,
        height: v ? 15 : 24,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        countdownMode: 'duration',
        countdownDurationSec: 300,
        countdownTargetTime: '19:30',
        countdownFinishText: 'COMEÇANDO AGORA',
        style: {
          fontFamily: 'mono',
          fontSizeCqw: v ? 14 : 9.2,
          fontWeight: 700,
          textAlign: 'center',
          color: '#ffffff',
          textShadow: true,
        },
        anim: makeAnim('zoom', 100, 'breathe', 5),
      };
    case 'agenda':
      return {
        id: makeId('ly'),
        name: 'Agenda do culto',
        kind: 'agenda',
        guidedRole: 'agenda',
        x: v ? 8 : 30,
        y: v ? 32 : 20,
        width: v ? 84 : 46,
        height: v ? 46 : 60,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        agendaTitle: 'Programação',
        agendaItems: [
          { id: makeId('ag'), time: '19H00', label: 'Abertura e Oração' },
          { id: makeId('ag'), time: '19H15', label: 'Louvor e Adoração' },
          { id: makeId('ag'), time: '20H00', label: 'Palavra' },
        ],
        style: {
          fontFamily: 'sans',
          fontSizeCqw: v ? 3.5 : 1.7,
          color: '#ffffff',
          accentColor: '#93c5fd',
          bgColor: '#0f172a',
          bgOpacity: 0.5,
          backdropBlurPx: 14,
          borderColor: 'rgba(255,255,255,0.2)',
          borderWidth: 1,
          borderRadius: 24,
        },
        anim: makeAnim('rise', 140, 'none'),
      };
    case 'logo':
      return {
        id: makeId('ly'),
        name: 'Logotipo da igreja',
        kind: 'logo',
        x: v ? 36 : 42,
        y: v ? 12 : 10,
        width: v ? 28 : 16,
        height: v ? 10 : 14,
        rotation: 0,
        opacity: 0.92,
        zIndex,
        visible: true,
        locked: false,
        style: { mediaFit: 'contain' },
        anim: makeAnim('fade', 0, 'none'),
      };
    case 'ticker':
      return {
        id: makeId('ly'),
        name: 'Letreiro deslizante',
        kind: 'ticker',
        guidedRole: 'ticker',
        x: 0,
        y: v ? 88 : 90,
        width: 100,
        height: v ? 5.5 : 9.5,
        rotation: 0,
        opacity: 1,
        zIndex,
        visible: true,
        locked: false,
        text: 'SEJAM BEM-VINDOS  ·  CULTO DE DOMINGO ÀS 19H  ·  SIGA NOSSO INSTAGRAM',
        tickerSpeedSec: 22,
        tickerDirection: 'left',
        style: {
          fontFamily: 'sans',
          fontSizeCqw: v ? 3.1 : 1.5,
          fontWeight: 700,
          uppercase: true,
          letterSpacingEm: 0.16,
          color: '#ffffff',
          bgColor: '#1d4ed8',
          bgOpacity: 0.92,
        },
        anim: NO_ANIM,
      };
    case 'effect':
      return createEffectLayer('flare-gold', format, zIndex);
  }
}

export function createEffectLayer(
  variant: StudioFxLayerVariant,
  format: StudioFormat,
  zIndex: number,
  customColor?: string
): StudioLayer {
  const v = format === '9:16';
  const meta = STUDIO_FX_VARIANT_META[variant];
  const isSmoke = meta.category === 'smoke';
  const isShadow = meta.category === 'shadow';
  const isFullParticles =
    variant === 'embers-front' ||
    variant === 'stars-front' ||
    variant === 'bokeh-gold' ||
    variant === 'bokeh-cyan' ||
    variant === 'bokeh-rose';
  const isWideAnamorphic = variant === 'flare-anamorphic' || variant === 'flare-anamorphic-gold';
  const isSideShadow = variant === 'side-shadow-left' || variant === 'side-shadow-right';
  const isPillar = variant === 'flare-pillar';
  const isFullOverlay =
    isFullParticles ||
    variant === 'radial-shadow' ||
    variant === 'flare-prism' ||
    variant === 'flare-sunburst' ||
    variant === 'flare-duo-stage';

  let width = v ? 56 : 42;
  let height = v ? 30 : 36;
  let x = 28;
  let y = 28;

  if (isSmoke) {
    width = 100;
    height = variant === 'smoke-wisps' ? 68 : 48;
    x = 0;
    y = variant === 'smoke-wisps' ? 18 : 52;
  } else if (isShadow) {
    if (isSideShadow) {
      width = 58;
      height = 100;
      x = variant === 'side-shadow-left' ? 0 : 42;
      y = 0;
    } else if (variant === 'top-vignette') {
      width = 100;
      height = 52;
      x = 0;
      y = 0;
    } else if (variant === 'radial-shadow') {
      width = 100;
      height = 100;
      x = 0;
      y = 0;
    } else {
      // bottom-vignette & colored shadows
      width = 100;
      height = 56;
      x = 0;
      y = 44;
    }
  } else if (isFullOverlay) {
    width = 100;
    height = 100;
    x = 0;
    y = 0;
  } else if (isWideAnamorphic) {
    width = 96;
    height = 18;
    x = 2;
    y = 41;
  } else if (isPillar) {
    width = 36;
    height = 100;
    x = 32;
    y = 0;
  } else if (variant === 'flare-uplight') {
    width = 100;
    height = 48;
    x = 0;
    y = 52;
  } else if (variant === 'spotlight-cone' || variant === 'diagonal-spotlight') {
    width = 68;
    height = 92;
    x = 16;
    y = 0;
  }

  return {
    id: makeId('ly'),
    name: meta.label,
    kind: 'effect',
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: isShadow ? 0.94 : 0.92,
    zIndex,
    visible: true,
    locked: false,
    style: {
      blendMode: meta.defaultBlend,
      fxVariant: variant,
      fxColor: customColor ?? meta.defaultColor,
      fxIntensity: 1,
    },
    anim: makeAnim('fade', 80, isShadow ? 'none' : 'pulse', 5.2),
  };
}

export function createShapeVariantLayer(
  variant: StudioShapeVariant,
  format: StudioFormat,
  zIndex: number,
  label: string,
  accentColor = '#fbbf24'
): StudioLayer {
  const ratio = format === '16:9' ? 16 / 9 : format === '9:16' ? 9 / 16 : format === '4:5' ? 4 / 5 : 1;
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
  const isSquareAspect =
    variant === 'square' ||
    variant === 'square-outline' ||
    variant === 'rounded-outline' ||
    variant === 'circle' ||
    variant === 'ring' ||
    variant === 'diamond' ||
    variant === 'diamond-outline' ||
    variant === 'triangle' ||
    variant === 'triangle-outline' ||
    variant === 'pentagon' ||
    variant === 'hexagon' ||
    variant === 'hexagon-outline' ||
    variant === 'octagon' ||
    variant === 'star' ||
    variant === 'cross';

  let width = 38;
  let height = 28;
  if (variant === 'line') {
    width = 56;
    height = 1.2;
  } else if (variant === 'ribbon' || variant === 'pill-frame' || variant === 'pill-outline') {
    width = 54;
    height = format === '16:9' ? 14 : 11;
  } else if (variant === 'arch' || variant === 'arch-outline') {
    width = format === '16:9' ? 28 : 46;
    height = format === '16:9' ? 68 : 54;
  } else if (variant === 'rect-outline' || variant === 'double-frame' || variant === 'corner-frame') {
    width = 76;
    height = format === '16:9' ? 74 : 72;
  } else if (isSquareAspect) {
    width = format === '16:9' ? 20 : 32;
    height = Number(Math.min(68, Math.max(12, width * ratio)).toFixed(1));
  }

  return {
    id: makeId('ly'),
    name: label,
    kind: 'shape',
    x: Number(((100 - width) / 2).toFixed(1)),
    y: Number(((100 - height) / 2).toFixed(1)),
    width,
    height,
    rotation: 0,
    opacity: 1,
    zIndex,
    visible: true,
    locked: false,
    style: {
      shapeVariant: variant,
      bgColor: isOutline ? 'transparent' : accentColor,
      bgOpacity: isOutline ? 0 : 0.92,
      borderColor: isOutline ? '#ffffff' : 'rgba(255,255,255,0.2)',
      borderWidth: isOutline ? 4 : 0,
      borderRadius: variant === 'square' || variant === 'square-outline' || variant === 'rect-outline' ? 0 : variant === 'rounded-outline' ? 24 : 16,
      blendMode: 'normal',
    },
    anim: makeAnim('fade', 60, 'none', 5),
  };
}

export function createGraphicLayer(
  graphicId: string,
  format: StudioFormat,
  zIndex: number,
  accentColor = '#fbbf24'
): StudioLayer {
  const v = format === '9:16';
  const item = getStudioGraphicById(graphicId);
  const baseW = item ? item.defaultW : 18;
  const baseH = item ? item.defaultH : 22;
  const width = v ? Math.min(92, Math.round(baseW * 1.35)) : baseW;
  const height = v ? Math.min(82, Math.round(baseH * 0.78)) : baseH;
  return {
    id: makeId('ly'),
    name: item?.name ?? 'Elemento vetorial',
    kind: 'graphic',
    graphicId,
    x: Math.max(4, Math.round((100 - width) / 2)),
    y: Math.max(6, Math.round((100 - height) / 2)),
    width,
    height,
    rotation: 0,
    opacity: item?.category === 'molduras' ? 0.55 : 0.95,
    zIndex,
    visible: true,
    locked: false,
    style: {
      color: accentColor,
      graphicFillMode: 'solid',
      graphicGradient: [accentColor, '#ffffff'],
    },
    anim: makeAnim('zoom', 60, 'none'),
  };
}

