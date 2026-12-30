import { syncActivePage } from './studioPages';
import type { StudioArt, StudioBrandKit, StudioLayer } from '../types/studio';

const BRAND_KIT_STORAGE_KEY = 'lumina_studio_brand_kit_v1';

export const DEFAULT_BRAND_KIT: StudioBrandKit = {
  brandName: 'Nossa Igreja',
  churchAddress: '',
  churchInstagram: '',
  defaultTime: '',
  defaultSpeaker: '',
  primaryColor: '#0a1628',
  secondaryColor: '#1d4ed8',
  accentColor: '#fbbf24',
  textColor: '#ffffff',
  mutedTextColor: '#cbd5e1',
  headlineFont: 'classic',
  subtitleFont: 'sans',
  badgeFont: 'montserrat',
  updatedAt: 0,
};

export function loadBrandKit(): StudioBrandKit {
  try {
    const raw = localStorage.getItem(BRAND_KIT_STORAGE_KEY);
    if (!raw) return DEFAULT_BRAND_KIT;
    const parsed = JSON.parse(raw) as Partial<StudioBrandKit>;
    return {
      ...DEFAULT_BRAND_KIT,
      ...parsed,
    };
  } catch {
    return DEFAULT_BRAND_KIT;
  }
}

export function saveBrandKit(kit: StudioBrandKit): void {
  try {
    localStorage.setItem(
      BRAND_KIT_STORAGE_KEY,
      JSON.stringify({ ...kit, updatedAt: Date.now() })
    );
  } catch {
    // ignore storage errors
  }
}

function isColorDark(hex: string): boolean {
  const clean = hex.replace('#', '');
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
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return true;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.55;
}

export type BrandKitApplyScope = 'all' | 'colors' | 'fonts';

/**
 * Applies the saved Church Brand Kit selectively (all, colors only, or fonts only)
 * to any StudioArt while keeping layout positions and content untouched.
 */
export function applyBrandKitToArt(
  art: StudioArt,
  kit: StudioBrandKit,
  scope: BrandKitApplyScope
): StudioArt {
  const applyColors = scope === 'all' || scope === 'colors';
  const applyFonts = scope === 'all' || scope === 'fonts';
  const bgDark = isColorDark(kit.primaryColor);

  const nextLayers = art.layers.map((ly): StudioLayer => {
    const nextStyle = { ...ly.style };

    if (ly.kind === 'badge' || ly.guidedRole === 'badge') {
      if (applyFonts) nextStyle.fontFamily = kit.badgeFont;
      if (applyColors) {
        nextStyle.color = bgDark
          ? kit.textColor
          : isColorDark(kit.textColor)
            ? kit.textColor
            : '#0f172a';
        nextStyle.bgColor = kit.accentColor;
        nextStyle.bgOpacity = bgDark ? 0.22 : 0.16;
        nextStyle.borderColor = kit.accentColor;
      }
      return { ...ly, style: nextStyle };
    }

    if (ly.kind === 'text') {
      const isHeadline = ly.guidedRole === 'headline' || ly.guidedRole === 'verse';
      const isMuted =
        ly.guidedRole === 'subtitle' ||
        ly.guidedRole === 'body' ||
        ly.guidedRole === 'location';
      if (applyFonts) {
        nextStyle.fontFamily = isHeadline ? kit.headlineFont : kit.subtitleFont;
      }
      if (applyColors) {
        nextStyle.color = isMuted ? kit.mutedTextColor : kit.textColor;
        nextStyle.textGradient = undefined;
        nextStyle.textMetalStyle = undefined;
      }
      return { ...ly, style: nextStyle };
    }

    if (applyColors) {
      if (ly.kind === 'graphic') {
        nextStyle.color = kit.accentColor;
        if (nextStyle.graphicGradient) {
          nextStyle.graphicGradient = [kit.accentColor, kit.secondaryColor];
        }
      } else if (ly.kind === 'shape' && ly.style.shapeVariant === 'line') {
        nextStyle.bgColor = kit.accentColor;
      } else if (ly.kind === 'shape' && ly.style.shapeVariant === 'ring') {
        nextStyle.borderColor = kit.accentColor;
      } else if (ly.kind === 'ticker') {
        nextStyle.bgColor = kit.accentColor;
        if (applyFonts) nextStyle.fontFamily = kit.subtitleFont;
      } else if (ly.kind === 'agenda') {
        nextStyle.accentColor = kit.accentColor;
      }
    } else if (applyFonts && ly.kind === 'ticker') {
      nextStyle.fontFamily = kit.subtitleFont;
    }

    return { ...ly, style: nextStyle };
  });

  return syncActivePage({
    ...art,
    accentColor: applyColors ? kit.accentColor : art.accentColor,
    background: applyColors
      ? {
          ...art.background,
          kind: art.background.kind === 'theme' ? 'theme' : 'gradient',
          gradientStyle: 'linear',
          gradientColors: [kit.primaryColor, kit.secondaryColor, kit.accentColor],
          solidColor: kit.primaryColor,
          scrimOpacity: bgDark ? Math.max(0.28, art.background.scrimOpacity) : 0,
        }
      : art.background,
    layers: nextLayers,
    updatedAt: Date.now(),
  });
}
