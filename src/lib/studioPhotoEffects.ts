import type { StudioBlendMode, StudioDuotonePresetId } from '../types/studio';

export interface DuotonePreset {
  id: StudioDuotonePresetId;
  label: string;
  /** CSS filter applied to the image beneath the tint */
  filter: string;
  /** Overlay tint color (empty when none) */
  tintColor: string;
  /** Overlay tint opacity */
  tintOpacity: number;
  /** CSS mix-blend-mode / Canvas globalCompositeOperation */
  blendMode: StudioBlendMode;
  /** Preview swatch gradient */
  swatch: string;
}

export const DUOTONE_PRESETS: DuotonePreset[] = [
  {
    id: 'none',
    label: 'Original',
    filter: '',
    tintColor: '',
    tintOpacity: 0,
    blendMode: 'normal',
    swatch: 'linear-gradient(135deg, #334155, #94a3b8)',
  },
  {
    id: 'gold-sepia',
    label: 'Ouro Sépia',
    filter: 'grayscale(1) contrast(1.12) brightness(0.96)',
    tintColor: '#c98a2e',
    tintOpacity: 0.42,
    blendMode: 'soft-light',
    swatch: 'linear-gradient(135deg, #1e1306, #fbbf24)',
  },
  {
    id: 'midnight-blue',
    label: 'Azul Noite',
    filter: 'grayscale(1) contrast(1.16) brightness(0.88)',
    tintColor: '#1d4ed8',
    tintOpacity: 0.55,
    blendMode: 'multiply',
    swatch: 'linear-gradient(135deg, #060e24, #3b82f6)',
  },
  {
    id: 'emerald-sacred',
    label: 'Esmeralda',
    filter: 'grayscale(1) contrast(1.12) brightness(0.92)',
    tintColor: '#059669',
    tintOpacity: 0.48,
    blendMode: 'multiply',
    swatch: 'linear-gradient(135deg, #022c22, #34d399)',
  },
  {
    id: 'wine-solemn',
    label: 'Vinho',
    filter: 'grayscale(1) contrast(1.18) brightness(0.9)',
    tintColor: '#881337',
    tintOpacity: 0.55,
    blendMode: 'multiply',
    swatch: 'linear-gradient(135deg, #270712, #fb7185)',
  },
  {
    id: 'bw-editorial',
    label: 'P&B',
    filter: 'grayscale(1) contrast(1.24) brightness(0.95)',
    tintColor: '#000000',
    tintOpacity: 0.08,
    blendMode: 'normal',
    swatch: 'linear-gradient(135deg, #09090b, #e4e4e7)',
  },
  {
    id: 'warm-amber',
    label: 'Âmbar',
    filter: 'saturate(0.45) contrast(1.08) brightness(0.95)',
    tintColor: '#ea580c',
    tintOpacity: 0.28,
    blendMode: 'overlay',
    swatch: 'linear-gradient(135deg, #431407, #fb923c)',
  },
  {
    id: 'violet-worship',
    label: 'Violeta',
    filter: 'grayscale(1) contrast(1.16) brightness(0.9)',
    tintColor: '#6d28d9',
    tintOpacity: 0.52,
    blendMode: 'multiply',
    swatch: 'linear-gradient(135deg, #1e1b4b, #a78bfa)',
  },
];

export function getDuotonePreset(id: StudioDuotonePresetId | undefined): DuotonePreset {
  return DUOTONE_PRESETS.find((p) => p.id === id) ?? DUOTONE_PRESETS[0];
}

export function resolveImageTint(layer: {
  imageDuotone?: StudioDuotonePresetId;
  imageTintColor?: string;
  imageTintOpacity?: number;
  imageTintBlend?: StudioBlendMode;
}): {
  filter: string;
  tintColor: string;
  tintOpacity: number;
  blendMode: StudioBlendMode;
} {
  const preset = getDuotonePreset(layer.imageDuotone);
  const customTintOpacity = layer.imageTintOpacity ?? 0;
  const hasCustomTint = customTintOpacity > 0 && Boolean(layer.imageTintColor);

  if (hasCustomTint) {
    return {
      filter: layer.imageDuotone && layer.imageDuotone !== 'none' ? preset.filter : '',
      tintColor: layer.imageTintColor ?? preset.tintColor,
      tintOpacity: Math.max(0, Math.min(1, customTintOpacity)),
      blendMode: layer.imageTintBlend ?? (preset.blendMode !== 'normal' ? preset.blendMode : 'multiply'),
    };
  }

  return {
    filter: preset.filter,
    tintColor: preset.tintColor,
    tintOpacity: preset.tintOpacity,
    blendMode: preset.blendMode,
  };
}
