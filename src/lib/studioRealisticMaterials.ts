import type { CSSProperties } from 'react';
import type {
  StudioArt,
  StudioBadgeMaterial,
  StudioCountdownStyle,
  StudioTickerMaterial,
} from '../types/studio';

export const REALISTIC_TEX_SATIN_URL = '/studio-realistic/tex-satin-ribbon.jpg';
export const REALISTIC_TEX_METAL_URL = '/studio-realistic/tex-brushed-metal.jpg';

export const REALISTIC_TICKER_MATERIALS: Array<{
  id: StudioTickerMaterial;
  label: string;
  shortDesc: string;
}> = [
  { id: 'satin', label: 'Cetim / Tecido', shortDesc: 'Trama real com brilho macio' },
  { id: 'matte-tape', label: 'Fita Fosca', shortDesc: 'Textura fosca estilo gaffer/papel' },
  { id: 'brushed-metal', label: 'Metal Escovado', shortDesc: 'Aço/ouro escovado com bisel' },
  { id: 'broadcast-glass', label: 'Vidro Broadcast', shortDesc: 'Acrílico escuro/translúcido de TV' },
  { id: 'stage-vinyl', label: 'Vinil de Palco', shortDesc: 'Acabamento semi-brilho de evento' },
];

export const REALISTIC_COUNTDOWN_STYLES: Array<{
  id: StudioCountdownStyle;
  label: string;
}> = [
  { id: 'classic', label: 'Clássico' },
  { id: 'split-flap', label: 'Placa Mecânica (Split-Flap)' },
  { id: 'sculpted', label: 'Esculpido / Metálico' },
  { id: 'newyear-clock', label: 'Relógio Dourado (Ano Novo)' },
];

export const REALISTIC_BADGE_MATERIALS: Array<{
  id: StudioBadgeMaterial;
  label: string;
}> = [
  { id: 'metal-seal', label: 'Medalhão Metálico' },
  { id: 'satin-patch', label: 'Patch de Cetim' },
  { id: 'wax-seal', label: 'Lacre em Relevo' },
  { id: 'glass-disc', label: 'Disco de Vidro' },
];

export const REALISTIC_ANGLE_PRESETS = [0, -6, -12, -18, 8, 12];

export const REALISTIC_DURATION_PRESETS_SEC = [
  { label: '10s (Teste)', sec: 10 },
  { label: '2 min', sec: 120 },
  { label: '3 min', sec: 180 },
  { label: '5 min', sec: 300 },
  { label: '10 min', sec: 600 },
  { label: '15 min', sec: 900 },
];

export const REALISTIC_SEPARATOR_PRESETS = ['•', '—', '///', '✦', '·'];

export type RealisticPaletteId =
  | 'escura-editorial'
  | 'dourada-solene'
  | 'jovem-urbana'
  | 'clara-minimalista';

export interface RealisticPaletteDef {
  id: RealisticPaletteId;
  label: string;
  description: string;
  swatchColors: [string, string, string];
  stageMediaId: string;
  scrimOpacity: number;
  accentColor: string;
  primaryTextColor: string;
  secondaryTextColor: string;
  ribbonPrimaryBg: string;
  ribbonPrimaryText: string;
  ribbonSecondaryBg: string;
  ribbonSecondaryText: string;
  ribbonMaterial: StudioTickerMaterial;
  leadBgColor: string;
  leadTextColor: string;
  countdownColor: string;
  countdownCardBg: string;
  sealColor: string;
  sealTextColor: string;
  urgentColor: string;
}

export const REALISTIC_PALETTES: RealisticPaletteDef[] = [
  {
    id: 'escura-editorial',
    label: 'Escura Editorial',
    description: 'Palco de concreto escuro, cetim carmesim e tipografia marfim',
    swatchColors: ['#15181f', '#991b1b', '#f5f0e6'],
    stageMediaId: 'asset:photo-stage-dark-editorial',
    scrimOpacity: 0.24,
    accentColor: '#dc2626',
    primaryTextColor: '#f8f5ee',
    secondaryTextColor: '#d1d5db',
    ribbonPrimaryBg: '#9f1239',
    ribbonPrimaryText: '#fff7ed',
    ribbonSecondaryBg: '#1e293b',
    ribbonSecondaryText: '#f8fafc',
    ribbonMaterial: 'satin',
    leadBgColor: '#f8f5ee',
    leadTextColor: '#7f1d1d',
    countdownColor: '#f8f5ee',
    countdownCardBg: '#181a1f',
    sealColor: '#b91c1c',
    sealTextColor: '#fff7ed',
    urgentColor: '#f87171',
  },
  {
    id: 'dourada-solene',
    label: 'Dourada Solene',
    description: 'Veludo noturno, ouro escovado e luz âmbar de cerimônia',
    swatchColors: ['#14110f', '#b4873a', '#fef3c7'],
    stageMediaId: 'asset:photo-stage-gold-solemn',
    scrimOpacity: 0.2,
    accentColor: '#d4af37',
    primaryTextColor: '#fffbeb',
    secondaryTextColor: '#e7d5a8',
    ribbonPrimaryBg: '#9b7429',
    ribbonPrimaryText: '#fffbeb',
    ribbonSecondaryBg: '#271f18',
    ribbonSecondaryText: '#f6dfa4',
    ribbonMaterial: 'brushed-metal',
    leadBgColor: '#1a1410',
    leadTextColor: '#f5d487',
    countdownColor: '#f9e3ad',
    countdownCardBg: '#1d1712',
    sealColor: '#b38938',
    sealTextColor: '#fffbeb',
    urgentColor: '#fbbf24',
  },
  {
    id: 'jovem-urbana',
    label: 'Jovem Urbana',
    description: 'Estúdio dramático, vinil cobalto e laranja queimado',
    swatchColors: ['#0d1324', '#1d4ed8', '#ea580c'],
    stageMediaId: 'asset:photo-stage-youth-urban',
    scrimOpacity: 0.22,
    accentColor: '#f97316',
    primaryTextColor: '#f8fafc',
    secondaryTextColor: '#cbd5e1',
    ribbonPrimaryBg: '#c2410c',
    ribbonPrimaryText: '#fff7ed',
    ribbonSecondaryBg: '#1e3a8a',
    ribbonSecondaryText: '#eff6ff',
    ribbonMaterial: 'stage-vinyl',
    leadBgColor: '#0f172a',
    leadTextColor: '#fdba74',
    countdownColor: '#f8fafc',
    countdownCardBg: '#0f172a',
    sealColor: '#ea580c',
    sealTextColor: '#fff7ed',
    urgentColor: '#fb923c',
  },
  {
    id: 'clara-minimalista',
    label: 'Clara Minimalista',
    description: 'Travertino quente, fita fosca grafite e bronze discreto',
    swatchColors: ['#ebe4d8', '#262320', '#8c6d46'],
    stageMediaId: 'asset:photo-stage-light-minimal',
    scrimOpacity: 0.04,
    accentColor: '#8c6d46',
    primaryTextColor: '#1f1c19',
    secondaryTextColor: '#52493f',
    ribbonPrimaryBg: '#272420',
    ribbonPrimaryText: '#f5f0e8',
    ribbonSecondaryBg: '#7f6241',
    ribbonSecondaryText: '#fbf7f0',
    ribbonMaterial: 'matte-tape',
    leadBgColor: '#8c6d46',
    leadTextColor: '#fbf7f0',
    countdownColor: '#1f1c19',
    countdownCardBg: '#24211e',
    sealColor: '#7f6241',
    sealTextColor: '#fbf7f0',
    urgentColor: '#b91c1c',
  },
];

export function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (!Number.isFinite(num)) return [29, 78, 216];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = hexToRgbTuple(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const nr = factor < 0 ? r * (1 + factor) : r + (255 - r) * factor;
  const ng = factor < 0 ? g * (1 + factor) : g + (255 - g) * factor;
  const nb = factor < 0 ? b * (1 + factor) : b + (255 - b) * factor;
  return `rgb(${clamp(nr)}, ${clamp(ng)}, ${clamp(nb)})`;
}

export function rgbaFromHex(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgbTuple(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

export function buildRibbonSurfaceCss(
  material: StudioTickerMaterial,
  baseHex: string,
  opacity: number,
  castShadow = 0.65
): {
  container: CSSProperties;
  textureOverlay: CSSProperties | null;
  topBevel: CSSProperties;
  bottomBevel: CSSProperties;
} {
  const op = Math.max(0.1, Math.min(1, opacity));
  const dark = shadeHex(baseHex, -0.34);
  const mid = shadeHex(baseHex, -0.04);
  const lit = shadeHex(baseHex, material === 'brushed-metal' ? 0.3 : material === 'satin' ? 0.2 : 0.12);
  const sh = Math.max(0, Math.min(1, castShadow));
  const dropShadow =
    sh > 0.01
      ? `0 ${(sh * 22).toFixed(1)}px ${(sh * 44).toFixed(1)}px rgba(0,0,0,${(sh * 0.62).toFixed(2)}), 0 ${(sh * 6).toFixed(1)}px ${(sh * 14).toFixed(1)}px rgba(0,0,0,${(sh * 0.45).toFixed(2)}), inset 0 1px 0 rgba(255,255,255,${material === 'brushed-metal' ? '0.46' : '0.26'}), inset 0 -1px 0 rgba(0,0,0,0.42)`
      : `inset 0 1px 0 rgba(255,255,255,0.22), inset 0 -1px 0 rgba(0,0,0,0.38)`;

  if (material === 'brushed-metal') {
    return {
      container: {
        backgroundImage: `linear-gradient(180deg, ${lit} 0%, ${mid} 32%, ${dark} 68%, ${lit} 100%)`,
        boxShadow: dropShadow,
        opacity: op,
      },
      textureOverlay: {
        backgroundImage: `url(${REALISTIC_TEX_METAL_URL})`,
        backgroundSize: '420px auto',
        backgroundRepeat: 'repeat',
        mixBlendMode: 'overlay',
        opacity: 0.62,
      },
      topBevel: {
        background:
          'linear-gradient(90deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.68) 45%, rgba(255,255,255,0.16) 100%)',
      },
      bottomBevel: {
        background: 'linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.52) 100%)',
      },
    };
  }

  if (material === 'broadcast-glass') {
    return {
      container: {
        backgroundImage: `linear-gradient(180deg, ${rgbaFromHex(baseHex, Math.min(0.92, op * 0.76))} 0%, ${rgbaFromHex('#05070d', Math.min(0.94, op * 0.88))} 100%)`,
        backdropFilter: 'blur(14px) saturate(135%)',
        WebkitBackdropFilter: 'blur(14px) saturate(135%)',
        boxShadow: dropShadow,
      },
      textureOverlay: {
        backgroundImage: `linear-gradient(180deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.02) 48%, rgba(0,0,0,0.22) 100%)`,
        mixBlendMode: 'normal',
        opacity: 1,
      },
      topBevel: {
        background:
          'linear-gradient(90deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.62) 50%, rgba(255,255,255,0.22) 100%)',
      },
      bottomBevel: {
        background: 'linear-gradient(180deg, rgba(255,255,255,0.02) 0%, rgba(0,0,0,0.45) 100%)',
      },
    };
  }

  if (material === 'matte-tape') {
    return {
      container: {
        backgroundImage: `linear-gradient(180deg, ${rgbaFromHex(baseHex, op)} 0%, ${shadeHex(baseHex, -0.14)} 100%)`,
        boxShadow: dropShadow,
      },
      textureOverlay: {
        backgroundImage: `url(${REALISTIC_TEX_SATIN_URL})`,
        backgroundSize: '360px auto',
        backgroundRepeat: 'repeat',
        mixBlendMode: 'multiply',
        opacity: 0.24,
        filter: 'contrast(1.18) saturate(0)',
      },
      topBevel: {
        background: 'rgba(255,255,255,0.14)',
      },
      bottomBevel: {
        background: 'rgba(0,0,0,0.28)',
      },
    };
  }

  if (material === 'stage-vinyl') {
    return {
      container: {
        backgroundImage: `linear-gradient(180deg, ${lit} 0%, ${baseHex} 22%, ${baseHex} 66%, ${dark} 100%)`,
        boxShadow: dropShadow,
        opacity: op,
      },
      textureOverlay: {
        backgroundImage:
          'linear-gradient(180deg, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0.04) 44%, rgba(0,0,0,0.28) 100%)',
        mixBlendMode: 'normal',
        opacity: 1,
      },
      topBevel: {
        background:
          'linear-gradient(90deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.52) 50%, rgba(255,255,255,0.2) 100%)',
      },
      bottomBevel: {
        background: 'rgba(0,0,0,0.44)',
      },
    };
  }

  // Default: 'satin'
  return {
    container: {
      backgroundImage: `linear-gradient(180deg, ${lit} 0%, ${baseHex} 28%, ${mid} 62%, ${dark} 100%)`,
      boxShadow: dropShadow,
      opacity: op,
    },
    textureOverlay: {
      backgroundImage: `url(${REALISTIC_TEX_SATIN_URL})`,
      backgroundSize: '420px auto',
      backgroundRepeat: 'repeat',
      mixBlendMode: 'soft-light',
      opacity: 0.72,
    },
    topBevel: {
      background:
        'linear-gradient(90deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.42) 50%, rgba(255,255,255,0.14) 100%)',
    },
    bottomBevel: {
      background: 'linear-gradient(180deg, rgba(0,0,0,0.06) 0%, rgba(0,0,0,0.46) 100%)',
    },
  };
}

export function buildSealSurfaceCss(
  material: StudioBadgeMaterial,
  baseHex: string
): {
  outer: CSSProperties;
  texture: CSSProperties;
  innerPlate: CSSProperties;
} {
  const lit = shadeHex(baseHex, 0.34);
  const dark = shadeHex(baseHex, -0.42);
  const mid = shadeHex(baseHex, -0.06);

  if (material === 'wax-seal') {
    return {
      outer: {
        backgroundImage: `radial-gradient(circle at 32% 28%, ${lit} 0%, ${baseHex} 44%, ${dark} 100%)`,
        boxShadow:
          '0 18px 34px rgba(0,0,0,0.58), 0 4px 10px rgba(0,0,0,0.42), inset 0 2px 5px rgba(255,255,255,0.28), inset 0 -5px 10px rgba(0,0,0,0.5)',
      },
      texture: {
        backgroundImage: `url(${REALISTIC_TEX_SATIN_URL})`,
        backgroundSize: '260px auto',
        mixBlendMode: 'multiply',
        opacity: 0.25,
        filter: 'contrast(1.3) grayscale(1)',
      },
      innerPlate: {
        backgroundImage: `radial-gradient(circle at 38% 34%, ${mid} 0%, ${dark} 100%)`,
        boxShadow: 'inset 0 3px 8px rgba(0,0,0,0.56), 0 1px 0 rgba(255,255,255,0.2)',
      },
    };
  }

  if (material === 'glass-disc') {
    return {
      outer: {
        backgroundImage: `radial-gradient(circle at 30% 24%, ${rgbaFromHex(baseHex, 0.68)} 0%, ${rgbaFromHex('#05080f', 0.82)} 100%)`,
        backdropFilter: 'blur(14px) saturate(140%)',
        WebkitBackdropFilter: 'blur(14px) saturate(140%)',
        boxShadow:
          '0 16px 36px rgba(0,0,0,0.48), inset 0 1px 2px rgba(255,255,255,0.45), inset 0 -2px 8px rgba(0,0,0,0.45)',
      },
      texture: {
        backgroundImage:
          'linear-gradient(145deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.03) 44%, rgba(0,0,0,0.18) 100%)',
        mixBlendMode: 'normal',
        opacity: 1,
      },
      innerPlate: {
        backgroundImage: 'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.08), rgba(0,0,0,0.38))',
        boxShadow: 'inset 0 1px 4px rgba(0,0,0,0.45), 0 1px 0 rgba(255,255,255,0.18)',
      },
    };
  }

  if (material === 'satin-patch') {
    return {
      outer: {
        backgroundImage: `radial-gradient(circle at 35% 28%, ${lit} 0%, ${baseHex} 52%, ${dark} 100%)`,
        boxShadow:
          '0 14px 28px rgba(0,0,0,0.52), inset 0 1px 2px rgba(255,255,255,0.3), inset 0 -3px 6px rgba(0,0,0,0.42)',
      },
      texture: {
        backgroundImage: `url(${REALISTIC_TEX_SATIN_URL})`,
        backgroundSize: '260px auto',
        mixBlendMode: 'soft-light',
        opacity: 0.78,
      },
      innerPlate: {
        backgroundImage: `radial-gradient(circle at 40% 35%, ${shadeHex(baseHex, 0.08)} 0%, ${dark} 100%)`,
        boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.46), 0 1px 0 rgba(255,255,255,0.22)',
      },
    };
  }

  // Default: 'metal-seal'
  return {
    outer: {
      backgroundImage: `conic-gradient(from 215deg, ${lit} 0deg, ${mid} 68deg, ${dark} 145deg, ${lit} 228deg, ${dark} 312deg, ${lit} 360deg)`,
      boxShadow:
        '0 18px 36px rgba(0,0,0,0.6), 0 4px 10px rgba(0,0,0,0.4), inset 0 2px 2px rgba(255,255,255,0.48), inset 0 -3px 6px rgba(0,0,0,0.52)',
    },
    texture: {
      backgroundImage: `url(${REALISTIC_TEX_METAL_URL})`,
      backgroundSize: '260px auto',
      mixBlendMode: 'overlay',
      opacity: 0.55,
    },
    innerPlate: {
      backgroundImage: `radial-gradient(circle at 36% 28%, ${shadeHex(baseHex, 0.14)} 0%, ${baseHex} 42%, ${dark} 100%)`,
      boxShadow: 'inset 0 3px 8px rgba(0,0,0,0.58), 0 1px 1px rgba(255,255,255,0.34)',
    },
  };
}

export function applyRealisticPaletteToArt(
  art: StudioArt,
  paletteId: RealisticPaletteId
): StudioArt {
  const palette = REALISTIC_PALETTES.find((p) => p.id === paletteId);
  if (!palette) return art;

  let tickerIdx = 0;
  const nextLayers = art.layers.map((layer) => {
    if (layer.kind === 'ticker') {
      const isSecondary = tickerIdx > 0;
      tickerIdx += 1;
      return {
        ...layer,
        tickerMaterial: layer.tickerMaterial ? palette.ribbonMaterial : palette.ribbonMaterial,
        tickerLeadBgColor: palette.leadBgColor,
        tickerLeadTextColor: palette.leadTextColor,
        style: {
          ...layer.style,
          bgColor: isSecondary ? palette.ribbonSecondaryBg : palette.ribbonPrimaryBg,
          color: isSecondary ? palette.ribbonSecondaryText : palette.ribbonPrimaryText,
        },
      };
    }

    if (layer.kind === 'countdown') {
      return {
        ...layer,
        countdownUrgentColor: palette.urgentColor,
        style: {
          ...layer.style,
          color:
            layer.countdownStyle === 'split-flap'
              ? palette.primaryTextColor === '#1f1c19'
                ? '#f8f5ee'
                : palette.countdownColor
              : palette.countdownColor,
          bgColor: palette.countdownCardBg,
          textGradient: undefined,
        },
      };
    }

    if (layer.kind === 'badge') {
      return {
        ...layer,
        style: {
          ...layer.style,
          bgColor: palette.sealColor,
          color: palette.sealTextColor,
          borderColor: rgbaFromHex(palette.sealTextColor, 0.35),
        },
      };
    }

    if (layer.kind === 'text') {
      const isSub =
        layer.guidedRole === 'subtitle' ||
        layer.guidedRole === 'body' ||
        layer.guidedRole === 'dateTime' ||
        layer.guidedRole === 'location' ||
        layer.guidedRole === 'verse';
      return {
        ...layer,
        style: {
          ...layer.style,
          color: isSub ? palette.secondaryTextColor : palette.primaryTextColor,
          textGradient: undefined,
        },
      };
    }

    return layer;
  });

  return {
    ...art,
    accentColor: palette.accentColor,
    background: {
      ...art.background,
      kind: 'media',
      mediaId: palette.stageMediaId,
      mediaKind: 'image',
      mediaFit: 'cover',
      scrimOpacity: palette.scrimOpacity,
    },
    layers: nextLayers,
    updatedAt: Date.now(),
  };
}

// ─── Year-End Ornate Gold Clock & Draped Silk Shaders (1:1 DOM + Canvas 2D) ──

export function isLightHexColor(hex: string): boolean {
  const [r, g, b] = hexToRgbTuple(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum >= 0.54;
}

export const NY_CLOCK_DIAL_IVORY_URL = '/studio-realistic/ny-clock-dial-ivory.png';
export const NY_CLOCK_DIAL_DARK_URL = '/studio-realistic/ny-clock-dial-dark.png';
export const NY_IVORY_SILK_BG_URL = '/studio-realistic/ny-ivory-silk-bg.jpg';
export const NY_DARK_SILK_BG_URL = '/studio-realistic/ny-dark-silk-bg.jpg';
export const NY_IVORY_SILK_WIDE_URL = '/studio-realistic/ny-ivory-silk-wide.jpg';
export const NY_DARK_SILK_WIDE_URL = '/studio-realistic/ny-dark-silk-wide.jpg';

export function getNewYearClockDialUrl(dialBgHex = '#fbf6eb'): string {
  return isLightHexColor(dialBgHex) ? NY_CLOCK_DIAL_IVORY_URL : NY_CLOCK_DIAL_DARK_URL;
}

export function computeNewYearClockAngles(remainingSec: number): {
  hourDeg: number;
  minuteDeg: number;
  secondDeg: number;
} {
  const rem = Math.max(0, remainingSec);
  const secondDeg = rem === 0 ? 0 : -((rem % 60) * 6);
  const minuteDeg = rem === 0 ? 0 : -(((rem / 60) % 60) * 6);
  const hourDeg = rem === 0 ? 0 : -(((rem / 3600) % 12) * 30);
  return { hourDeg, minuteDeg, secondDeg };
}

const ROMAN_NUMERALS = [
  'XII',
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
];

export function drawOrnateGoldClockDial2d(
  ctx: CanvasRenderingContext2D,
  size: number,
  dialBgHex = '#fbf6eb',
  goldHex = '#d4a03a'
): void {
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size * 0.455;
  const rBezelInner = rOuter * 0.892;
  const rTrackOuter = rBezelInner * 0.962;
  const rTrackInner = rBezelInner * 0.898;
  const rNum = rBezelInner * 0.725;
  const rInnerRing = rBezelInner * 0.535;
  const isLightDial = isLightHexColor(dialBgHex);

  const goldBright = shadeHex(goldHex, 0.72);
  const goldLight = shadeHex(goldHex, 0.38);
  const goldDark = shadeHex(goldHex, -0.45);
  const goldDeep = shadeHex(goldHex, -0.68);
  const inkMain = isLightDial ? shadeHex(goldHex, -0.46) : shadeHex(goldHex, 0.54);
  const inkSubtle = isLightDial ? shadeHex(goldHex, -0.22) : shadeHex(goldHex, 0.25);

  ctx.save();

  ctx.save();
  ctx.shadowColor = 'rgba(42, 26, 5, 0.34)';
  ctx.shadowBlur = size * 0.042;
  ctx.shadowOffsetY = size * 0.018;
  ctx.fillStyle = goldDark;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const bezelGrad = ctx.createLinearGradient(
    cx - rOuter * 0.82,
    cy - rOuter * 0.82,
    cx + rOuter * 0.82,
    cy + rOuter * 0.82
  );
  bezelGrad.addColorStop(0, goldBright);
  bezelGrad.addColorStop(0.16, goldLight);
  bezelGrad.addColorStop(0.32, goldHex);
  bezelGrad.addColorStop(0.5, goldDeep);
  bezelGrad.addColorStop(0.68, goldLight);
  bezelGrad.addColorStop(0.84, goldBright);
  bezelGrad.addColorStop(1, goldDark);

  ctx.fillStyle = bezelGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
  ctx.fill();

  const midRimR = (rOuter + rBezelInner) / 2;
  ctx.strokeStyle = rgbaFromHex('#fff7d6', 0.48);
  ctx.lineWidth = Math.max(1.2, size * 0.0038);
  ctx.beginPath();
  ctx.arc(cx, cy, midRimR + (rOuter - rBezelInner) * 0.14, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = rgbaFromHex('#2e1a03', 0.46);
  ctx.lineWidth = Math.max(1, size * 0.0035);
  ctx.beginPath();
  ctx.arc(cx, cy, rBezelInner + size * 0.003, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rBezelInner, 0, Math.PI * 2);
  ctx.clip();

  const dialGrad = ctx.createRadialGradient(
    cx - rBezelInner * 0.18,
    cy - rBezelInner * 0.22,
    rBezelInner * 0.04,
    cx,
    cy,
    rBezelInner
  );
  if (isLightDial) {
    dialGrad.addColorStop(0, shadeHex(dialBgHex, 0.35));
    dialGrad.addColorStop(0.62, dialBgHex);
    dialGrad.addColorStop(0.89, shadeHex(dialBgHex, -0.07));
    dialGrad.addColorStop(1, shadeHex(dialBgHex, -0.18));
  } else {
    dialGrad.addColorStop(0, shadeHex(dialBgHex, 0.16));
    dialGrad.addColorStop(0.68, dialBgHex);
    dialGrad.addColorStop(1, shadeHex(dialBgHex, -0.35));
  }
  ctx.fillStyle = dialGrad;
  ctx.fillRect(cx - rBezelInner, cy - rBezelInner, rBezelInner * 2, rBezelInner * 2);

  const rimShadow = ctx.createRadialGradient(cx, cy, rBezelInner * 0.82, cx, cy, rBezelInner);
  rimShadow.addColorStop(0, 'rgba(0,0,0,0)');
  rimShadow.addColorStop(1, 'rgba(56,34,8,0.28)');
  ctx.fillStyle = rimShadow;
  ctx.beginPath();
  ctx.arc(cx, cy, rBezelInner, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = inkSubtle;
  ctx.lineWidth = Math.max(1, size * 0.0022);
  ctx.beginPath();
  ctx.arc(cx, cy, rTrackOuter, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, rTrackInner, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    ctx.beginPath();
    ctx.moveTo(cx + cos * rTrackInner, cy + sin * rTrackInner);
    ctx.lineTo(cx + cos * rTrackOuter, cy + sin * rTrackOuter);
    ctx.strokeStyle = isHour ? inkMain : rgbaFromHex(goldHex, isLightDial ? 0.65 : 0.48);
    ctx.lineWidth = isHour ? Math.max(1.8, size * 0.0052) : Math.max(0.8, size * 0.002);
    ctx.stroke();

    if (isHour) {
      const rBead = (rTrackOuter + rBezelInner) * 0.5;
      ctx.fillStyle = goldLight;
      ctx.beginPath();
      ctx.arc(cx + cos * rBead, cy + sin * rBead, size * 0.0046, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = rgbaFromHex(goldHex, isLightDial ? 0.52 : 0.62);
  ctx.lineWidth = Math.max(1, size * 0.0026);
  ctx.beginPath();
  ctx.arc(cx, cy, rInnerRing, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(0.8, size * 0.0014);
  ctx.beginPath();
  ctx.arc(cx, cy, rInnerRing * 0.96, 0, Math.PI * 2);
  ctx.stroke();

  const fontSize = size * 0.076;
  ctx.font = `600 ${fontSize.toFixed(1)}px "Cinzel", "Cormorant Garamond", "Georgia", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let h = 0; h < 12; h++) {
    const theta = (h / 12) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(theta) * rNum;
    const y = cy + Math.sin(theta) * rNum;
    ctx.save();
    ctx.translate(x, y);
    const rot = h >= 4 && h <= 8 ? theta - Math.PI / 2 : theta + Math.PI / 2;
    ctx.rotate(rot);

    ctx.fillStyle = isLightDial ? 'rgba(255,252,240,0.85)' : 'rgba(0,0,0,0.55)';
    ctx.fillText(ROMAN_NUMERALS[h], 0, size * 0.0022);

    const numGrad = ctx.createLinearGradient(0, -fontSize * 0.5, 0, fontSize * 0.5);
    numGrad.addColorStop(0, isLightDial ? inkMain : goldBright);
    numGrad.addColorStop(0.52, inkSubtle);
    numGrad.addColorStop(1, goldDark);
    ctx.fillStyle = numGrad;
    ctx.fillText(ROMAN_NUMERALS[h], 0, 0);
    ctx.restore();
  }

  const rRosette = size * 0.074;
  ctx.save();
  ctx.translate(cx, cy);
  for (let p = 0; p < 8; p++) {
    ctx.save();
    ctx.rotate((p * Math.PI) / 4);
    const petalGrad = ctx.createLinearGradient(0, 0, 0, -rRosette);
    petalGrad.addColorStop(0, goldDark);
    petalGrad.addColorStop(0.55, goldHex);
    petalGrad.addColorStop(1, goldLight);
    ctx.fillStyle = petalGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(rRosette * 0.24, -rRosette * 0.45, 0, -rRosette);
    ctx.quadraticCurveTo(-rRosette * 0.24, -rRosette * 0.45, 0, 0);
    ctx.fill();
    ctx.strokeStyle = rgbaFromHex('#3a2305', 0.35);
    ctx.lineWidth = Math.max(0.7, size * 0.0014);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  ctx.restore();
  ctx.restore();
}

function drawBrushedMetalStreaks(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  width: number,
  height: number,
  seed: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 64; i++) {
    const sy = y0 + rand() * height;
    const isLight = rand() > 0.48;
    ctx.fillStyle = isLight ? 'rgba(255,248,220,0.08)' : 'rgba(58,34,4,0.09)';
    ctx.fillRect(x0, sy, width, Math.max(0.6, height * 0.004));
  }
  ctx.restore();
}

function traceSculptedCathedralHand(
  ctx: CanvasRenderingContext2D,
  length: number,
  baseW: number,
  tailLen: number,
  isHour: boolean
): void {
  const neckY = -length * (isHour ? 0.56 : 0.62);
  const bulbW = baseW * (isHour ? 1.52 : 1.38);
  const bulbY = -length * (isHour ? 0.72 : 0.76);
  const waistW = baseW * 0.54;
  ctx.beginPath();
  ctx.moveTo(0, tailLen);
  ctx.quadraticCurveTo(baseW * 0.75, tailLen * 0.52, baseW * 0.62, 0);
  ctx.lineTo(waistW, neckY);
  ctx.bezierCurveTo(bulbW, neckY - length * 0.04, bulbW, bulbY - length * 0.05, 0, -length);
  ctx.bezierCurveTo(-bulbW, bulbY - length * 0.05, -bulbW, neckY - length * 0.04, -waistW, neckY);
  ctx.lineTo(-baseW * 0.62, 0);
  ctx.quadraticCurveTo(-baseW * 0.75, tailLen * 0.52, 0, tailLen);
  ctx.closePath();
}

function paintBeveledBrassHand(
  ctx: CanvasRenderingContext2D,
  length: number,
  baseW: number,
  tailLen: number,
  goldHex: string,
  isHour: boolean,
  withShadow: boolean
): void {
  const goldSpecular = '#fff7db';
  const goldBright = shadeHex(goldHex, 0.58);
  const goldMid = shadeHex(goldHex, 0.06);
  const goldBronze = shadeHex(goldHex, -0.34);
  const goldDeep = shadeHex(goldHex, -0.64);
  const eyeCenterY = -length * (isHour ? 0.715 : 0.755);
  const eyeRx = baseW * (isHour ? 0.54 : 0.46);
  const eyeRy = length * (isHour ? 0.092 : 0.084);

  const renderBody = (target: CanvasRenderingContext2D) => {
    target.save();
    traceSculptedCathedralHand(target, length, baseW, tailLen, isHour);
    target.clip();

    // Full metallic base fill
    const baseGrad = target.createLinearGradient(-baseW * 1.4, -length, baseW * 1.4, tailLen);
    baseGrad.addColorStop(0, goldBright);
    baseGrad.addColorStop(0.28, goldHex);
    baseGrad.addColorStop(0.55, goldMid);
    baseGrad.addColorStop(0.82, goldBronze);
    baseGrad.addColorStop(1, goldDeep);
    target.fillStyle = baseGrad;
    target.fillRect(-baseW * 2.2, -length * 1.08, baseW * 4.4, length * 1.08 + tailLen * 1.15);

    // Split 3D bevel — left lit facet
    const leftFacet = target.createLinearGradient(-baseW * 1.4, 0, 0, 0);
    leftFacet.addColorStop(0, goldDeep);
    leftFacet.addColorStop(0.32, goldBright);
    leftFacet.addColorStop(0.85, goldSpecular);
    leftFacet.addColorStop(1, goldBright);
    target.fillStyle = leftFacet;
    target.fillRect(-baseW * 2.2, -length * 1.08, baseW * 2.2, length * 1.08 + tailLen * 1.15);

    // Split 3D bevel — right shadow facet
    const rightFacet = target.createLinearGradient(0, 0, baseW * 1.4, 0);
    rightFacet.addColorStop(0, goldMid);
    rightFacet.addColorStop(0.5, goldBronze);
    rightFacet.addColorStop(0.92, goldDeep);
    rightFacet.addColorStop(1, goldBronze);
    target.fillStyle = rightFacet;
    target.fillRect(0, -length * 1.08, baseW * 2.2, length * 1.08 + tailLen * 1.15);

    // Subtle longitudinal highlight variation (overhead studio softbox reflection)
    const sheenGrad = target.createLinearGradient(0, -length, 0, tailLen);
    sheenGrad.addColorStop(0, 'rgba(255,250,232,0.52)');
    sheenGrad.addColorStop(0.32, 'rgba(255,244,200,0.08)');
    sheenGrad.addColorStop(0.56, 'rgba(30,16,0,0.22)');
    sheenGrad.addColorStop(0.78, 'rgba(255,242,196,0.28)');
    sheenGrad.addColorStop(1, 'rgba(28,15,0,0.34)');
    target.fillStyle = sheenGrad;
    target.fillRect(-baseW * 2.2, -length * 1.08, baseW * 4.4, length * 1.08 + tailLen * 1.15);

    // Pierced cathedral eye cutout
    target.save();
    target.globalCompositeOperation = 'destination-out';
    target.beginPath();
    target.ellipse(0, eyeCenterY, eyeRx, eyeRy, 0, 0, Math.PI * 2);
    target.fill();
    target.restore();

    // Brushed metal micro-grain
    drawBrushedMetalStreaks(
      target,
      -baseW * 2,
      -length,
      baseW * 4,
      length + tailLen,
      isHour ? 1337 : 7331
    );

    // Machined center ridge line
    target.strokeStyle = 'rgba(255,250,224,0.72)';
    target.lineWidth = Math.max(0.8, baseW * 0.08);
    target.beginPath();
    target.moveTo(0, tailLen * 0.86);
    target.lineTo(0, eyeCenterY + eyeRy * 1.05);
    target.moveTo(0, eyeCenterY - eyeRy * 1.05);
    target.lineTo(0, -length * 0.94);
    target.stroke();

    // Dark recessed right-side edge bevel inside clip
    target.strokeStyle = 'rgba(42,24,2,0.52)';
    target.lineWidth = Math.max(0.9, baseW * 0.1);
    target.beginPath();
    target.ellipse(0, eyeCenterY, eyeRx, eyeRy, 0, 0, Math.PI * 2);
    target.stroke();

    target.restore();

    // Outer razor specular rim + subtle dark contour for crisp brass contrast against ivory & dark dials
    target.save();
    traceSculptedCathedralHand(target, length, baseW, tailLen, isHour);
    target.strokeStyle = 'rgba(46,26,4,0.44)';
    target.lineWidth = Math.max(0.8, baseW * 0.065);
    target.stroke();
    target.restore();

    // Inner eye brass highlight ring
    target.save();
    target.strokeStyle = 'rgba(255,246,210,0.68)';
    target.lineWidth = Math.max(0.65, baseW * 0.052);
    target.beginPath();
    target.ellipse(0, eyeCenterY, eyeRx + baseW * 0.04, eyeRy + baseW * 0.04, 0, -Math.PI * 0.95, Math.PI * 0.15);
    target.stroke();
    target.restore();
  };

  if (withShadow && typeof document !== 'undefined') {
    const pad = Math.ceil(baseW * 3.2);
    const cw = Math.ceil(baseW * 4.4 + pad * 2);
    const ch = Math.ceil(length + tailLen + pad * 2);
    const off = document.createElement('canvas');
    off.width = cw;
    off.height = ch;
    const octx = off.getContext('2d');
    if (octx) {
      octx.translate(cw / 2, pad + length);
      renderBody(octx);
      ctx.save();
      ctx.shadowColor = 'rgba(20, 11, 2, 0.46)';
      ctx.shadowBlur = Math.max(3, baseW * 0.42);
      ctx.shadowOffsetX = Math.max(1.2, baseW * 0.14);
      ctx.shadowOffsetY = Math.max(2, baseW * 0.24);
      ctx.drawImage(off, -cw / 2, -(pad + length));
      ctx.restore();
      return;
    }
  }
  renderBody(ctx);
}

function paintBeveledSecondHand(
  ctx: CanvasRenderingContext2D,
  radius: number,
  goldHex: string
): void {
  const goldSpecular = '#fff7db';
  const goldLight = shadeHex(goldHex, 0.55);
  const goldDark = shadeHex(goldHex, -0.58);
  const topY = -radius * 0.74;
  const botY = radius * 0.22;
  const shaftW = Math.max(1.1, radius * 0.0115);

  ctx.save();
  ctx.shadowColor = 'rgba(20, 11, 2, 0.4)';
  ctx.shadowBlur = Math.max(2.5, radius * 0.025);
  ctx.shadowOffsetX = Math.max(0.8, radius * 0.008);
  ctx.shadowOffsetY = Math.max(1.5, radius * 0.015);

  const g = ctx.createLinearGradient(-shaftW * 2, 0, shaftW * 2, 0);
  g.addColorStop(0, goldDark);
  g.addColorStop(0.35, goldSpecular);
  g.addColorStop(0.68, goldLight);
  g.addColorStop(1, goldDark);

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-shaftW * 0.42, topY);
  ctx.lineTo(shaftW * 0.42, topY);
  ctx.lineTo(shaftW * 1.12, botY * 0.65);
  ctx.lineTo(shaftW * 0.62, botY);
  ctx.lineTo(-shaftW * 0.62, botY);
  ctx.lineTo(-shaftW * 1.12, botY * 0.65);
  ctx.closePath();
  ctx.fill();

  // Ornate pierced counterweight circle
  const ringY = radius * 0.145;
  const ringR = radius * 0.031;
  ctx.beginPath();
  ctx.arc(0, ringY, ringR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = goldDark;
  ctx.lineWidth = Math.max(0.6, shaftW * 0.35);
  ctx.stroke();

  // Fine tip spearhead accent
  ctx.beginPath();
  ctx.arc(0, topY + radius * 0.022, shaftW * 0.95, 0, Math.PI * 2);
  ctx.fillStyle = goldLight;
  ctx.fill();
  ctx.restore();
}

function paintDomedBrassCap(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  capR: number,
  goldHex: string
): void {
  const goldBright = shadeHex(goldHex, 0.64);
  const goldDark = shadeHex(goldHex, -0.58);
  const goldDeep = shadeHex(goldHex, -0.78);

  ctx.save();
  // Cast shadow on hands
  ctx.save();
  ctx.shadowColor = 'rgba(18, 10, 2, 0.56)';
  ctx.shadowBlur = capR * 0.9;
  ctx.shadowOffsetX = capR * 0.16;
  ctx.shadowOffsetY = capR * 0.24;
  ctx.fillStyle = goldDeep;
  ctx.beginPath();
  ctx.arc(cx, cy, capR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outer lathe-turned flange
  const flangeGrad = ctx.createLinearGradient(cx - capR, cy - capR, cx + capR, cy + capR);
  flangeGrad.addColorStop(0, '#fff7dc');
  flangeGrad.addColorStop(0.28, goldBright);
  flangeGrad.addColorStop(0.55, goldDark);
  flangeGrad.addColorStop(0.84, goldBright);
  flangeGrad.addColorStop(1, goldDeep);
  ctx.fillStyle = flangeGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, capR, 0, Math.PI * 2);
  ctx.fill();

  // Recessed groove ring
  ctx.strokeStyle = 'rgba(34,18,2,0.55)';
  ctx.lineWidth = Math.max(0.7, capR * 0.1);
  ctx.beginPath();
  ctx.arc(cx, cy, capR * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  // Inner domed jewel pin
  const domeR = capR * 0.66;
  const domeGrad = ctx.createRadialGradient(
    cx - domeR * 0.34,
    cy - domeR * 0.38,
    domeR * 0.08,
    cx,
    cy,
    domeR
  );
  domeGrad.addColorStop(0, '#fffdf0');
  domeGrad.addColorStop(0.28, goldBright);
  domeGrad.addColorStop(0.68, goldHex);
  domeGrad.addColorStop(1, goldDeep);
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, domeR, 0, Math.PI * 2);
  ctx.fill();

  // Razor glint highlight
  ctx.fillStyle = 'rgba(255,253,240,0.88)';
  ctx.beginPath();
  ctx.ellipse(cx - domeR * 0.28, cy - domeR * 0.3, domeR * 0.22, domeR * 0.13, -0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawOrnateGoldClockHands2d(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  angles: { hourDeg: number; minuteDeg: number; secondDeg: number },
  goldHex = '#d4a03a',
  showSecondHand = true
): void {
  // Hour hand
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angles.hourDeg * Math.PI) / 180);
  paintBeveledBrassHand(ctx, radius * 0.48, radius * 0.052, radius * 0.14, goldHex, true, true);
  ctx.restore();

  // Minute hand
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angles.minuteDeg * Math.PI) / 180);
  paintBeveledBrassHand(ctx, radius * 0.70, radius * 0.038, radius * 0.16, goldHex, false, true);
  ctx.restore();

  // Second hand
  if (showSecondHand) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((angles.secondDeg * Math.PI) / 180);
    paintBeveledSecondHand(ctx, radius, goldHex);
    ctx.restore();
  }

  // Domed brass jewel center cap
  paintDomedBrassCap(ctx, cx, cy, radius * 0.058, goldHex);
}

const clockHandSpriteCache = new Map<string, string>();

export function getRealisticClockHandDataUrl(
  part: 'hour' | 'minute' | 'second' | 'cap',
  goldHex = '#d4a03a',
  canvasSize = 800
): string | null {
  if (typeof document === 'undefined') return null;
  const key = `${part}|${goldHex.toLowerCase()}|${canvasSize}`;
  const hit = clockHandSpriteCache.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = canvasSize;
  canvas.height = canvasSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = canvasSize / 2;
  const cy = canvasSize / 2;
  // Matches exact 880x880 dial ratio (outer bezel sits at 0.486 * size)
  const radius = canvasSize * 0.47;

  if (part === 'hour') {
    ctx.save();
    ctx.translate(cx, cy);
    paintBeveledBrassHand(ctx, radius * 0.48, radius * 0.052, radius * 0.14, goldHex, true, true);
    ctx.restore();
  } else if (part === 'minute') {
    ctx.save();
    ctx.translate(cx, cy);
    paintBeveledBrassHand(ctx, radius * 0.70, radius * 0.038, radius * 0.16, goldHex, false, true);
    ctx.restore();
  } else if (part === 'second') {
    ctx.save();
    ctx.translate(cx, cy);
    paintBeveledSecondHand(ctx, radius, goldHex);
    ctx.restore();
  } else {
    paintDomedBrassCap(ctx, cx, cy, radius * 0.058, goldHex);
  }

  const url = canvas.toDataURL('image/png');
  if (clockHandSpriteCache.size > 32) clockHandSpriteCache.clear();
  clockHandSpriteCache.set(key, url);
  return url;
}

const clockDialDataUrlCache = new Map<string, string>();

export function getOrnateGoldClockDialDataUrl(
  dialBgHex = '#fbf6eb',
  goldHex = '#d4a03a',
  size = 768
): string | null {
  if (typeof document === 'undefined') return null;
  const key = `${dialBgHex.toLowerCase()}|${goldHex.toLowerCase()}|${size}`;
  const hit = clockDialDataUrlCache.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  drawOrnateGoldClockDial2d(ctx, size, dialBgHex, goldHex);
  const url = canvas.toDataURL('image/png');
  if (clockDialDataUrlCache.size > 16) clockDialDataUrlCache.clear();
  clockDialDataUrlCache.set(key, url);
  return url;
}

export function drawGoldSilkCorners2d(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  silkHex = '#d4a03a'
): void {
  const deep = shadeHex(silkHex, -0.58);
  const mid = silkHex;
  const bright = shadeHex(silkHex, 0.56);
  const pearl = shadeHex(silkHex, 0.84);

  const drawFoldBand = (
    p0: [number, number],
    c1: [number, number],
    c2: [number, number],
    p1: [number, number],
    width: number,
    flipShadow = false
  ) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.save();
    ctx.strokeStyle = 'rgba(65, 38, 6, 0.24)';
    ctx.lineWidth = width * 1.1;
    ctx.filter = `blur(${Math.max(4, Math.round(width * 0.16))}px)`;
    ctx.translate(flipShadow ? width * 0.08 : -width * 0.08, width * 0.12);
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], p1[0], p1[1]);
    ctx.stroke();
    ctx.restore();

    const gx0 = Math.min(p0[0], p1[0]);
    const gy0 = Math.min(p0[1], p1[1]);
    const gx1 = Math.max(p0[0], p1[0]);
    const gy1 = Math.max(p0[1], p1[1]);
    const silkGrad = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
    silkGrad.addColorStop(0, deep);
    silkGrad.addColorStop(0.28, mid);
    silkGrad.addColorStop(0.55, bright);
    silkGrad.addColorStop(0.78, mid);
    silkGrad.addColorStop(1, deep);

    ctx.strokeStyle = silkGrad;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], p1[0], p1[1]);
    ctx.stroke();

    const ridgeGrad = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
    ridgeGrad.addColorStop(0, 'rgba(255,250,225,0.05)');
    ridgeGrad.addColorStop(0.45, pearl);
    ridgeGrad.addColorStop(0.72, bright);
    ridgeGrad.addColorStop(1, 'rgba(255,250,225,0.12)');
    ctx.strokeStyle = ridgeGrad;
    ctx.lineWidth = width * 0.34;
    ctx.globalAlpha *= 0.85;
    ctx.beginPath();
    ctx.moveTo(p0[0] + width * 0.04, p0[1] - width * 0.04);
    ctx.bezierCurveTo(
      c1[0] + width * 0.05,
      c1[1] - width * 0.05,
      c2[0] + width * 0.04,
      c2[1] - width * 0.04,
      p1[0],
      p1[1]
    );
    ctx.stroke();

    ctx.strokeStyle = deep;
    ctx.lineWidth = width * 0.12;
    ctx.globalAlpha *= 0.72;
    ctx.beginPath();
    ctx.moveTo(p0[0] - width * 0.16, p0[1] + width * 0.16);
    ctx.bezierCurveTo(
      c1[0] - width * 0.16,
      c1[1] + width * 0.16,
      c2[0] - width * 0.16,
      c2[1] + width * 0.16,
      p1[0] - width * 0.1,
      p1[1] + width * 0.1
    );
    ctx.stroke();

    ctx.restore();
  };

  const baseScale = Math.min(w, h);

  drawFoldBand(
    [w * 0.42, -h * 0.06],
    [w * 0.62, h * 0.08],
    [w * 0.84, h * 0.16],
    [w * 1.12, h * 0.36],
    baseScale * 0.19,
    false
  );
  drawFoldBand(
    [w * 0.56, -h * 0.08],
    [w * 0.74, h * 0.1],
    [w * 0.88, h * 0.22],
    [w * 1.08, h * 0.28],
    baseScale * 0.145,
    false
  );
  drawFoldBand(
    [w * 0.72, -h * 0.05],
    [w * 0.86, h * 0.07],
    [w * 0.94, h * 0.14],
    [w * 1.06, h * 0.18],
    baseScale * 0.11,
    false
  );

  drawFoldBand(
    [-w * 0.12, h * 0.68],
    [w * 0.12, h * 0.8],
    [w * 0.28, h * 0.92],
    [w * 0.52, h * 1.08],
    baseScale * 0.19,
    true
  );
  drawFoldBand(
    [-w * 0.08, h * 0.76],
    [w * 0.14, h * 0.88],
    [w * 0.26, h * 0.96],
    [w * 0.42, h * 1.08],
    baseScale * 0.135,
    true
  );
  drawFoldBand(
    [-w * 0.06, h * 0.86],
    [w * 0.08, h * 0.94],
    [w * 0.16, h * 0.99],
    [w * 0.28, h * 1.06],
    baseScale * 0.1,
    true
  );
}

const silkCornersUrlCache = new Map<string, string>();

export function getGoldSilkCornersDataUrl(silkHex = '#d4a03a'): string | null {
  if (typeof document === 'undefined') return null;
  const key = silkHex.toLowerCase();
  const hit = silkCornersUrlCache.get(key);
  if (hit) return hit;

  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 960;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  drawGoldSilkCorners2d(ctx, canvas.width, canvas.height, silkHex);
  const url = canvas.toDataURL('image/png');
  if (silkCornersUrlCache.size > 16) silkCornersUrlCache.clear();
  silkCornersUrlCache.set(key, url);
  return url;
}
