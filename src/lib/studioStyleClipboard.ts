import { useEffect, useState } from 'react';
import type { StudioLayer, StudioLayerKind, StudioLayerStyle } from '../types/studio';

export interface CopiedLayerStyle {
  sourceKind: StudioLayerKind;
  sourceName: string;
  copiedAt: number;
  opacity: number;
  style: Partial<StudioLayerStyle>;
  imageStyle?: {
    imageDuotone?: StudioLayer['imageDuotone'];
    imageDuotoneShadow?: string;
    imageDuotoneHighlight?: string;
    imageDuotoneIntensity?: number;
    imageTintColor?: string;
    imageTintOpacity?: number;
    imageRimColor?: string;
    imageRimSize?: number;
    imageSharpen?: number;
    imageDenoise?: number;
    imageGrain?: number;
    imageGrainSize?: StudioLayer['imageGrainSize'];
    imageGrainMono?: boolean;
    imageMask?: StudioLayer['imageMask'];
  };
}

let clipboard: CopiedLayerStyle | null = null;
const listeners = new Set<(item: CopiedLayerStyle | null) => void>();

function emit() {
  for (const fn of listeners) fn(clipboard);
}

const TEXT_STYLE_KEYS: Array<keyof StudioLayerStyle> = [
  'fontFamily',
  'fontWeight',
  'italic',
  'underline',
  'strikethrough',
  'uppercase',
  'textAlign',
  'letterSpacingEm',
  'wordSpacingEm',
  'lineHeight',
  'color',
  'textShadow',
  'textGradient',
  'textGradientAngle',
  'textStrokeWidth',
  'textStrokeColor',
  'textGlowColor',
  'textGlowSize',
  'textShadowStyle',
  'textMetalStyle',
  'textEffect',
  'textEffectColor',
  'textEffectOffset',
  'textEffectThickness',
  'textShadowOffsetX',
  'textShadowOffsetY',
  'textShadowBlur',
  'textShadowColor',
  'textShadowOpacity',
  'textHighlightEnabled',
  'textHighlightColor',
  'textHighlightOpacity',
  'textHighlightRadius',
  'textHighlightPad',
  'textHighlightPadY',
];

const BOX_STYLE_KEYS: Array<keyof StudioLayerStyle> = [
  'bgColor',
  'bgOpacity',
  'cardGradient',
  'cardGradientAngle',
  'backdropBlurPx',
  'borderColor',
  'borderWidth',
  'borderStyle',
  'borderRadius',
  'paddingCqw',
  'boxShadow',
  'clipMask',
  'clipMaskRadius',
  'blendMode',
  'filterBrightness',
  'filterContrast',
  'filterSaturate',
  'filterBlur',
  'filterHue',
];

const RESETTABLE_TEXT_KEYS: ReadonlySet<keyof StudioLayerStyle> = new Set([
  'italic',
  'underline',
  'strikethrough',
  'textShadow',
  'textGradient',
  'textGradientAngle',
  'textStrokeWidth',
  'textStrokeColor',
  'textGlowColor',
  'textGlowSize',
  'textShadowStyle',
  'textMetalStyle',
  'textEffect',
  'textEffectColor',
  'textEffectOffset',
  'textEffectThickness',
  'textShadowOffsetX',
  'textShadowOffsetY',
  'textShadowBlur',
  'textShadowColor',
  'textShadowOpacity',
  'textHighlightEnabled',
  'textHighlightColor',
  'textHighlightOpacity',
  'textHighlightRadius',
  'textHighlightPad',
  'textHighlightPadY',
]);

const RESETTABLE_BOX_KEYS: ReadonlySet<keyof StudioLayerStyle> = new Set([
  'cardGradient',
  'cardGradientAngle',
  'backdropBlurPx',
  'borderWidth',
  'borderStyle',
  'boxShadow',
]);

function cloneStyleVal<T>(v: T): T {
  return Array.isArray(v) ? ([...v] as unknown as T) : v;
}

export function copyLayerStyle(layer: StudioLayer): CopiedLayerStyle {
  const picked: Partial<StudioLayerStyle> = {};
  for (const k of [...TEXT_STYLE_KEYS, ...BOX_STYLE_KEYS]) {
    if (layer.style[k] !== undefined) {
      (picked as Record<string, unknown>)[k] = cloneStyleVal(layer.style[k]);
    }
  }
  const entry: CopiedLayerStyle = {
    sourceKind: layer.kind,
    sourceName: layer.name,
    copiedAt: Date.now(),
    opacity: layer.opacity,
    style: picked,
    imageStyle:
      layer.kind === 'image' || layer.kind === 'video'
        ? {
            imageDuotone: layer.imageDuotone,
            imageDuotoneShadow: layer.imageDuotoneShadow,
            imageDuotoneHighlight: layer.imageDuotoneHighlight,
            imageDuotoneIntensity: layer.imageDuotoneIntensity,
            imageTintColor: layer.imageTintColor,
            imageTintOpacity: layer.imageTintOpacity,
            imageRimColor: layer.imageRimColor,
            imageRimSize: layer.imageRimSize,
            imageSharpen: layer.imageSharpen,
            imageDenoise: layer.imageDenoise,
            imageGrain: layer.imageGrain,
            imageGrainSize: layer.imageGrainSize,
            imageGrainMono: layer.imageGrainMono,
            imageMask: layer.imageMask,
          }
        : undefined,
  };
  clipboard = entry;
  emit();
  return entry;
}

/**
 * Applies compatible visual properties from the copied style onto a target layer
 * without touching its text content, media asset, name, position or size.
 */
export function applyCopiedStyleToLayer(
  target: StudioLayer,
  copied: CopiedLayerStyle | null = clipboard
): StudioLayer {
  if (!copied) return target;
  const nextStyle: StudioLayerStyle = { ...target.style };

  const targetIsText = target.kind === 'text' || target.kind === 'badge';
  const sourceIsText = copied.sourceKind === 'text' || copied.sourceKind === 'badge';

  if (targetIsText && sourceIsText) {
    for (const k of TEXT_STYLE_KEYS) {
      if (copied.style[k] !== undefined) {
        (nextStyle as Record<string, unknown>)[k] = cloneStyleVal(copied.style[k]);
      } else if (RESETTABLE_TEXT_KEYS.has(k)) {
        (nextStyle as Record<string, unknown>)[k] = undefined;
      }
    }
  } else if (targetIsText && copied.style.color) {
    // Allow borrowing primary color from shapes/other layers cleanly
    nextStyle.color = copied.style.color;
  }

  if (target.kind === 'shape' || target.kind === 'badge' || target.kind === 'text') {
    if (copied.sourceKind === target.kind || (copied.sourceKind === 'shape' && target.kind === 'shape')) {
      for (const k of BOX_STYLE_KEYS) {
        if (copied.style[k] !== undefined) {
          (nextStyle as Record<string, unknown>)[k] = cloneStyleVal(copied.style[k]);
        } else if (RESETTABLE_BOX_KEYS.has(k)) {
          (nextStyle as Record<string, unknown>)[k] = undefined;
        }
      }
    }
  }

  if (copied.style.blendMode !== undefined) {
    nextStyle.blendMode = copied.style.blendMode;
  }

  let updated: StudioLayer = {
    ...target,
    opacity: copied.opacity,
    style: nextStyle,
  };

  if (copied.imageStyle && (target.kind === 'image' || target.kind === 'video')) {
    updated = {
      ...updated,
      style: {
        ...updated.style,
        ...(copied.style.filterBrightness !== undefined
          ? { filterBrightness: copied.style.filterBrightness }
          : {}),
        ...(copied.style.filterContrast !== undefined
          ? { filterContrast: copied.style.filterContrast }
          : {}),
        ...(copied.style.filterSaturate !== undefined
          ? { filterSaturate: copied.style.filterSaturate }
          : {}),
        ...(copied.style.filterBlur !== undefined ? { filterBlur: copied.style.filterBlur } : {}),
        ...(copied.style.filterHue !== undefined ? { filterHue: copied.style.filterHue } : {}),
      },
      imageDuotone: copied.imageStyle.imageDuotone ?? target.imageDuotone,
      imageDuotoneShadow: copied.imageStyle.imageDuotoneShadow ?? target.imageDuotoneShadow,
      imageDuotoneHighlight: copied.imageStyle.imageDuotoneHighlight ?? target.imageDuotoneHighlight,
      imageDuotoneIntensity: copied.imageStyle.imageDuotoneIntensity ?? target.imageDuotoneIntensity,
      imageTintColor: copied.imageStyle.imageTintColor ?? target.imageTintColor,
      imageTintOpacity: copied.imageStyle.imageTintOpacity ?? target.imageTintOpacity,
      imageRimColor: copied.imageStyle.imageRimColor ?? target.imageRimColor,
      imageRimSize: copied.imageStyle.imageRimSize ?? target.imageRimSize,
      imageSharpen: copied.imageStyle.imageSharpen ?? target.imageSharpen,
      imageDenoise: copied.imageStyle.imageDenoise ?? target.imageDenoise,
      imageGrain: copied.imageStyle.imageGrain ?? target.imageGrain,
      imageGrainSize: copied.imageStyle.imageGrainSize ?? target.imageGrainSize,
      imageGrainMono: copied.imageStyle.imageGrainMono ?? target.imageGrainMono,
      imageMask: copied.imageStyle.imageMask ?? target.imageMask,
    };
  }

  return updated;
}

export function getCopiedLayerStyle(): CopiedLayerStyle | null {
  return clipboard;
}

export function clearCopiedLayerStyle(): void {
  clipboard = null;
  emit();
}

export function describeCopiedStyle(entry: CopiedLayerStyle | null): string {
  if (!entry) return '';
  return `Estilo · ${entry.sourceName}`;
}

export function useStyleClipboard(): CopiedLayerStyle | null {
  const [state, setState] = useState<CopiedLayerStyle | null>(clipboard);
  useEffect(() => {
    listeners.add(setState);
    return () => {
      listeners.delete(setState);
    };
  }, []);
  return state;
}
