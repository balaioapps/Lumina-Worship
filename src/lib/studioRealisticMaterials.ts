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
