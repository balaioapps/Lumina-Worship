import {
  STUDIO_COLOR_PALETTES_PRO,
  STUDIO_GRADIENT_PRESETS,
} from '../data/studioBackgrounds';
import { STUDIO_FONT_PAIRINGS } from '../data/studioFonts';
import { STUDIO_GRAPHICS } from '../data/studioGraphics';
import {
  STUDIO_PRINCIPAL_TEMPLATES,
  STUDIO_TEMPLATES,
  convertArtFormat,
  createArtFromTemplate,
  createDefaultLayer,
  createGraphicLayer,
} from '../data/studioTemplates';
import { THEME_PRESETS } from '../data/themes';
import { syncActivePage } from './studioPages';
import type {
  StudioArt,
  StudioArtCategory,
  StudioBackground,
  StudioColorPalette,
  StudioFormat,
  StudioLayer,
} from '../types/studio';

export type StudioRandomMode = 'style' | 'template' | 'generate';

export const RANDOM_MODE_META: Record<
  StudioRandomMode,
  { label: string; shortLabel: string; description: string }
> = {
  style: {
    label: 'Variar estilo',
    shortLabel: 'Estilo',
    description: 'Troca fundo, paleta e fonte mantendo seus textos e posições.',
  },
  template: {
    label: 'Sortear modelo',
    shortLabel: 'Modelo',
    description: 'Abre um modelo pronto aleatório da galeria no formato ativo.',
  },
  generate: {
    label: 'Gerar arte nova',
    shortLabel: 'Gerar',
    description: 'Cria uma composição nova combinando layout, fundo, paleta e fontes.',
  },
};

function pickDifferent<T>(items: T[], exclude?: (item: T) => boolean): T {
  const pool = exclude ? items.filter((item) => !exclude(item)) : items;
  const source = pool.length > 0 ? pool : items;
  return source[Math.floor(Math.random() * source.length)];
}

function getPhotoThemes() {
  const nonMinimal = THEME_PRESETS.filter((t) => Boolean(t.backdropImageUrl) && !t.minimal);
  return nonMinimal.length > 0 ? nonMinimal : THEME_PRESETS;
}

function getHighContrastPalettes(): StudioColorPalette[] {
  const dark = STUDIO_COLOR_PALETTES_PRO.filter((p) => p.category !== 'claro');
  return dark.length > 0 ? dark : STUDIO_COLOR_PALETTES_PRO;
}

/**
 * Picks a random template ID different from the previous one (optionally filtered by category).
 */
export function pickRandomTemplateId(
  currentTemplateId?: string,
  filterCategory?: 'all' | StudioArtCategory
): string {
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const basePool = isOffline ? STUDIO_PRINCIPAL_TEMPLATES : STUDIO_TEMPLATES;
  const filtered =
    filterCategory && filterCategory !== 'all'
      ? basePool.filter((t) => t.category === filterCategory)
      : basePool;
  const pool = filtered.length > 1 ? filtered : basePool;
  return pickDifferent(pool, (t) => t.id === currentTemplateId).id;
}

/**
 * Creates a fresh art from a random template, preserving the given record ID if desired
 * so Undo/Redo seamlessly rolls back to the previous art.
 */
export function buildRandomTemplateArt(
  format: StudioFormat,
  options?: {
    preserveId?: string;
    currentTemplateId?: string;
    filterCategory?: 'all' | StudioArtCategory;
  }
): { art: StudioArt; templateName: string } {
  const chosenId = pickRandomTemplateId(options?.currentTemplateId, options?.filterCategory);
  const tpl = STUDIO_TEMPLATES.find((t) => t.id === chosenId) ?? STUDIO_TEMPLATES[0];
  const created = createArtFromTemplate(chosenId, format);
  return {
    art: options?.preserveId ? { ...created, id: options.preserveId } : created,
    templateName: tpl.name,
  };
}

/**
 * Harmonically randomizes background (photorealistic theme or curated gradient),
 * color palette, and font pairing while preserving all user text, images, QR codes, and positions.
 */
export function randomizeArtStyle(art: StudioArt): {
  art: StudioArt;
  paletteName: string;
  pairingName: string;
  bgLabel: string;
} {
  const palette = pickDifferent(
    STUDIO_COLOR_PALETTES_PRO,
    (p) => p.accent.toLowerCase() === art.accentColor?.toLowerCase()
  );
  const isLight = palette.category === 'claro';

  const currentHeadlineFont =
    art.layers.find((l) => l.guidedRole === 'headline')?.style.fontFamily ??
    art.layers.find((l) => l.kind === 'text')?.style.fontFamily;
  const pairing = pickDifferent(STUDIO_FONT_PAIRINGS, (fp) => fp.headline === currentHeadlineFont);

  const usePhotoTheme = !isLight && Math.random() < 0.65;
  const photoThemes = getPhotoThemes();
  const chosenTheme = usePhotoTheme
    ? pickDifferent(photoThemes, (t) => t.id === art.background.themeId)
    : null;
  const chosenGrad = !usePhotoTheme
    ? pickDifferent(
        STUDIO_GRADIENT_PRESETS.filter((g) => (isLight ? true : g.category !== 'claro')),
        (g) => g.colors[0] === art.background.gradientColors[0]
      )
    : null;

  const gradColors: [string, string, string?] = isLight
    ? palette.gradient
    : chosenGrad?.colors ?? palette.gradient;

  const nextBg: StudioBackground =
    usePhotoTheme && chosenTheme
      ? {
          ...art.background,
          kind: 'theme',
          themeId: chosenTheme.id,
          scrimOpacity: 0.44,
          vignetteStrength: 0.56,
          gradientColors: palette.gradient,
          solidColor: palette.gradient[0],
        }
      : {
          ...art.background,
          kind: chosenGrad?.kind === 'mesh' ? 'mesh' : 'gradient',
          gradientStyle: chosenGrad?.style ?? 'linear',
          gradientAngle: chosenGrad?.angle ?? 135,
          gradientColors: gradColors,
          meshColors: chosenGrad?.meshColors,
          solidColor: gradColors[0],
          scrimOpacity: isLight ? 0 : 0.22,
          vignetteStrength: isLight ? 0.14 : 0.48,
        };

  const nextLayers = art.layers.map((ly): StudioLayer => {
    if (ly.kind === 'badge' || ly.guidedRole === 'badge') {
      return {
        ...ly,
        style: {
          ...ly.style,
          fontFamily: pairing.badge,
          color: isLight ? palette.text : '#ffffff',
          borderColor: palette.accent,
          bgColor: palette.accent,
          bgOpacity: isLight ? 0.14 : 0.22,
        },
      };
    }
    if (ly.kind === 'text') {
      const isHeadline = ly.guidedRole === 'headline' || ly.guidedRole === 'verse';
      const isMutedRole =
        ly.guidedRole === 'subtitle' ||
        ly.guidedRole === 'body' ||
        ly.guidedRole === 'location';
      return {
        ...ly,
        style: {
          ...ly.style,
          fontFamily: isHeadline ? pairing.headline : pairing.subtitle,
          color: isMutedRole ? palette.muted : palette.text,
          textGradient: undefined,
          textMetalStyle: undefined,
        },
      };
    }
    if (ly.kind === 'graphic') {
      return {
        ...ly,
        style: {
          ...ly.style,
          color: palette.accent,
          graphicGradient: ly.style.graphicGradient
            ? [palette.accent, palette.muted]
            : ly.style.graphicGradient,
        },
      };
    }
    if (ly.kind === 'shape' && ly.style.shapeVariant === 'line') {
      return { ...ly, style: { ...ly.style, bgColor: palette.accent } };
    }
    if (ly.kind === 'shape' && ly.style.shapeVariant === 'ring') {
      return { ...ly, style: { ...ly.style, borderColor: palette.accent } };
    }
    if (ly.kind === 'ticker') {
      return {
        ...ly,
        style: { ...ly.style, fontFamily: pairing.subtitle, bgColor: palette.accent },
      };
    }
    if (ly.kind === 'agenda') {
      return { ...ly, style: { ...ly.style, accentColor: palette.accent } };
    }
    return ly;
  });

  return {
    art: syncActivePage({
      ...art,
      accentColor: palette.accent,
      background: nextBg,
      layers: nextLayers,
      updatedAt: Date.now(),
    }),
    paletteName: palette.name,
    pairingName: pairing.name,
    bgLabel: chosenTheme ? chosenTheme.name : chosenGrad?.name ?? 'Degradê',
  };
}

interface GeneratedCopySet {
  category: StudioArtCategory;
  badge: string;
  headline: string;
  subtitle: string;
  footer: string;
}

const GENERATED_COPY_SETS: GeneratedCopySet[] = [
  {
    category: 'culto',
    badge: 'DOMINGO · 19H',
    headline: 'NOITE DE ADORAÇÃO',
    subtitle: 'Venha celebrar a presença de Deus com sua família',
    footer: 'Entrada franca · Traga um convidado',
  },
  {
    category: 'evento',
    badge: 'CONFERÊNCIA',
    headline: 'TEMPO DE RENOVO',
    subtitle: 'Três noites de palavra, louvor e comunhão',
    footer: 'Sexta a Domingo · 19h30',
  },
  {
    category: 'versiculo',
    badge: 'SALMOS 23:1',
    headline: 'O Senhor é o meu pastor',
    subtitle: 'De nada terei falta; em verdes pastos me faz repousar.',
    footer: 'Palavra para hoje',
  },
  {
    category: 'boas-vindas',
    badge: 'SEJA BEM-VINDO',
    headline: 'ESTA CASA É SUA',
    subtitle: 'Que a paz de Cristo encha o seu coração nesta noite',
    footer: 'Fique à vontade para cultuar conosco',
  },
  {
    category: 'ministerio',
    badge: 'ORAÇÃO & INTERCESSÃO',
    headline: 'CLAMOR PELA CIDADE',
    subtitle: 'Unidos em fé intercedendo pelas famílias e lares',
    footer: 'Toda quarta-feira · 20h',
  },
  {
    category: 'culto',
    badge: 'NOITE DA PALAVRA',
    headline: 'FÉ QUE TRANSFORMA',
    subtitle: 'Estudo bíblico profundo e momentos de comunhão',
    footer: 'Quinta-feira · 19h30',
  },
  {
    category: 'evento',
    badge: 'ENCONTRO DE JOVENS',
    headline: 'LUZ NESTA GERAÇÃO',
    subtitle: 'Música ao vivo, mensagem relevante e novas amizades',
    footer: 'Sábado · 19h · Auditório principal',
  },
];

type LayoutSkeleton =
  | 'centered-solemn'
  | 'editorial-left'
  | 'framed-minimal'
  | 'impact-band'
  | 'cinema-top-bottom';

const SKELETON_IDS: LayoutSkeleton[] = [
  'centered-solemn',
  'editorial-left',
  'framed-minimal',
  'impact-band',
  'cinema-top-bottom',
];

/**
 * Generates a brand-new balanced StudioArt combining a curated layout skeleton,
 * photorealistic backdrop or gradient, harmonic color palette, font pairing, and subtle ornament.
 */
export function generateRandomArt(
  format: StudioFormat,
  preserveId?: string
): { art: StudioArt; layoutName: string } {
  const baseFormat: StudioFormat =
    format === '9:16' || format === '4:5' ? '9:16' : '16:9';
  const isV = baseFormat === '9:16';
  const copy = pickDifferent(GENERATED_COPY_SETS);
  const palette = pickDifferent(getHighContrastPalettes());
  const pairing = pickDifferent(STUDIO_FONT_PAIRINGS);
  const skeleton = pickDifferent(SKELETON_IDS);
  const usePhoto = Math.random() < 0.72;
  const photoTheme = usePhoto ? pickDifferent(getPhotoThemes()) : null;
  const gradPreset = !usePhoto
    ? pickDifferent(STUDIO_GRADIENT_PRESETS.filter((g) => g.category !== 'claro'))
    : null;

  const decorPool = STUDIO_GRAPHICS.filter(
    (g) => g.category === 'cristaos' || g.category === 'divisores'
  );
  const chosenGraphic = decorPool.length > 0 ? pickDifferent(decorPool) : null;

  const baseId =
    preserveId ?? `art-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const layers: StudioLayer[] = [];

  const makeText = (
    role: StudioLayer['guidedRole'],
    name: string,
    text: string,
    x: number,
    y: number,
    w: number,
    h: number,
    zIndex: number,
    fontSizeCqw: number,
    fontFamily: StudioLayer['style']['fontFamily'],
    color: string,
    textAlign: 'left' | 'center' | 'right',
    extra?: Partial<StudioLayer['style']>
  ): StudioLayer => {
    const base = createDefaultLayer('text', format, zIndex);
    return {
      ...base,
      name,
      guidedRole: role,
      text,
      x,
      y,
      width: w,
      height: h,
      style: {
        ...base.style,
        fontSizeCqw,
        fontFamily,
        color,
        textAlign,
        fontWeight: role === 'headline' ? 800 : 500,
        lineHeight: role === 'headline' ? 1.06 : 1.32,
        letterSpacingEm: role === 'headline' ? 0.02 : 0.01,
        textShadow: true,
        textShadowStyle: 'deep',
        ...extra,
      },
    };
  };

  const makeBadge = (
    x: number,
    y: number,
    w: number,
    zIndex: number,
    textAlign: 'left' | 'center' | 'right' = 'center'
  ): StudioLayer => {
    const base = createDefaultLayer('badge', format, zIndex);
    return {
      ...base,
      name: 'Selo superior',
      guidedRole: 'badge',
      text: copy.badge,
      x,
      y,
      width: w,
      height: isV ? 5 : 6.5,
      style: {
        ...base.style,
        fontFamily: pairing.badge,
        fontSizeCqw: isV ? 2.6 : 1.65,
        color: '#ffffff',
        bgColor: palette.accent,
        bgOpacity: 0.22,
        borderColor: palette.accent,
        borderWidth: 1,
        borderRadius: 999,
        textAlign,
        letterSpacingEm: 0.16,
        uppercase: true,
      },
    };
  };

  const makeAccentLine = (x: number, y: number, w: number, zIndex: number): StudioLayer => {
    const base = createDefaultLayer('shape', format, zIndex);
    return {
      ...base,
      name: 'Linha de destaque',
      x,
      y,
      width: w,
      height: isV ? 0.32 : 0.45,
      opacity: 0.9,
      style: {
        ...base.style,
        shapeVariant: 'line',
        bgColor: palette.accent,
        bgOpacity: 1,
        borderRadius: 999,
      },
    };
  };

  const isVerse = copy.category === 'versiculo';

  if (skeleton === 'centered-solemn') {
    if (chosenGraphic) {
      const g = createGraphicLayer(chosenGraphic.id, format, 1, palette.accent);
      layers.push({
        ...g,
        x: isV ? 42 : 46.5,
        y: isV ? 16 : 13,
        width: isV ? 16 : 7,
        height: isV ? 9 : 12,
        opacity: 0.72,
      });
    }
    layers.push(makeBadge(isV ? 24 : 37, isV ? 29 : 29, isV ? 52 : 26, 2, 'center'));
    layers.push(
      makeText(
        'headline',
        'Título principal',
        copy.headline,
        isV ? 8 : 10,
        isV ? 37 : 38,
        isV ? 84 : 80,
        isV ? 16 : 19,
        3,
        isV ? 8.2 : 6.4,
        pairing.headline,
        palette.text,
        'center',
        { uppercase: !isVerse }
      )
    );
    layers.push(makeAccentLine(isV ? 40 : 44, isV ? 55 : 60, isV ? 20 : 12, 4));
    layers.push(
      makeText(
        'subtitle',
        'Subtítulo',
        copy.subtitle,
        isV ? 10 : 18,
        isV ? 58 : 64,
        isV ? 80 : 64,
        isV ? 10 : 10,
        5,
        isV ? 3.5 : 2.3,
        pairing.subtitle,
        palette.muted,
        'center'
      )
    );
    layers.push(
      makeText(
        'location',
        'Rodapé',
        copy.footer,
        isV ? 12 : 24,
        isV ? 80 : 81,
        isV ? 76 : 52,
        6,
        6,
        isV ? 2.4 : 1.55,
        pairing.badge,
        palette.accent,
        'center',
        { uppercase: true, letterSpacingEm: 0.14 }
      )
    );
  } else if (skeleton === 'editorial-left') {
    const barBase = createDefaultLayer('shape', format, 1);
    layers.push({
      ...barBase,
      name: 'Barra vertical',
      x: isV ? 9 : 8,
      y: isV ? 28 : 24,
      width: isV ? 1.1 : 0.6,
      height: isV ? 36 : 48,
      opacity: 0.9,
      style: {
        ...barBase.style,
        shapeVariant: 'rect',
        bgColor: palette.accent,
        bgOpacity: 1,
        borderRadius: 4,
      },
    });
    layers.push(makeBadge(isV ? 13 : 11, isV ? 28 : 25, isV ? 52 : 26, 2, 'left'));
    layers.push(
      makeText(
        'headline',
        'Título principal',
        copy.headline,
        isV ? 13 : 11,
        isV ? 35 : 34,
        isV ? 78 : 70,
        isV ? 18 : 24,
        3,
        isV ? 8.0 : 6.2,
        pairing.headline,
        palette.text,
        'left',
        { uppercase: !isVerse }
      )
    );
    layers.push(
      makeText(
        'subtitle',
        'Subtítulo',
        copy.subtitle,
        isV ? 13 : 11,
        isV ? 55 : 60,
        isV ? 76 : 56,
        10,
        4,
        isV ? 3.4 : 2.35,
        pairing.subtitle,
        palette.muted,
        'left'
      )
    );
    layers.push(
      makeText(
        'location',
        'Rodapé',
        copy.footer,
        isV ? 13 : 11,
        isV ? 72 : 76,
        isV ? 72 : 52,
        6,
        5,
        isV ? 2.4 : 1.55,
        pairing.badge,
        palette.accent,
        'left',
        { uppercase: true, letterSpacingEm: 0.14 }
      )
    );
  } else if (skeleton === 'framed-minimal') {
    const frame = createDefaultLayer('shape', format, 1);
    layers.push({
      ...frame,
      name: 'Moldura fina',
      x: isV ? 7 : 6,
      y: isV ? 9 : 9,
      width: isV ? 86 : 88,
      height: isV ? 78 : 82,
      opacity: 0.85,
      style: {
        ...frame.style,
        shapeVariant: 'rect',
        bgColor: 'transparent',
        bgOpacity: 0,
        borderColor: palette.accent,
        borderWidth: 1.5,
        borderRadius: 12,
      },
    });
    layers.push(makeBadge(isV ? 26 : 38, isV ? 24 : 24, isV ? 48 : 24, 2, 'center'));
    layers.push(
      makeText(
        'headline',
        'Título principal',
        copy.headline,
        isV ? 12 : 13,
        isV ? 34 : 35,
        isV ? 76 : 74,
        isV ? 18 : 22,
        3,
        isV ? 7.6 : 5.9,
        pairing.headline,
        palette.text,
        'center',
        { uppercase: !isVerse }
      )
    );
    layers.push(makeAccentLine(isV ? 38 : 42, isV ? 55 : 60, isV ? 24 : 16, 4));
    layers.push(
      makeText(
        'subtitle',
        'Subtítulo',
        copy.subtitle,
        isV ? 14 : 20,
        isV ? 59 : 65,
        isV ? 72 : 60,
        10,
        5,
        isV ? 3.2 : 2.15,
        pairing.subtitle,
        palette.muted,
        'center'
      )
    );
    layers.push(
      makeText(
        'location',
        'Rodapé',
        copy.footer,
        isV ? 15 : 25,
        isV ? 78 : 79,
        isV ? 70 : 50,
        6,
        6,
        isV ? 2.2 : 1.45,
        pairing.badge,
        palette.accent,
        'center',
        { uppercase: true, letterSpacingEm: 0.16 }
      )
    );
  } else if (skeleton === 'impact-band') {
    const band = createDefaultLayer('shape', format, 1);
    layers.push({
      ...band,
      name: 'Faixa translúcida',
      x: isV ? 6 : 8,
      y: isV ? 30 : 26,
      width: isV ? 88 : 84,
      height: isV ? 38 : 48,
      opacity: 1,
      style: {
        ...band.style,
        shapeVariant: 'rect',
        bgColor: '#060a12',
        bgOpacity: 0.56,
        borderColor: palette.accent,
        borderWidth: 1,
        borderRadius: 18,
        backdropBlurPx: 10,
      },
    });
    layers.push(makeBadge(isV ? 26 : 38, isV ? 34 : 31, isV ? 48 : 24, 2, 'center'));
    layers.push(
      makeText(
        'headline',
        'Título principal',
        copy.headline,
        isV ? 10 : 12,
        isV ? 41 : 39,
        isV ? 80 : 76,
        16,
        3,
        isV ? 7.6 : 6.0,
        pairing.headline,
        palette.text,
        'center',
        { uppercase: !isVerse }
      )
    );
    layers.push(
      makeText(
        'subtitle',
        'Subtítulo',
        copy.subtitle,
        isV ? 12 : 18,
        isV ? 56 : 58,
        isV ? 76 : 64,
        10,
        4,
        isV ? 3.1 : 2.15,
        pairing.subtitle,
        palette.muted,
        'center'
      )
    );
    layers.push(
      makeText(
        'location',
        'Rodapé',
        copy.footer,
        isV ? 14 : 24,
        isV ? 74 : 79,
        isV ? 72 : 52,
        6,
        5,
        isV ? 2.5 : 1.55,
        pairing.badge,
        palette.accent,
        'center',
        { uppercase: true, letterSpacingEm: 0.14 }
      )
    );
  } else {
    layers.push(makeBadge(isV ? 24 : 37, isV ? 14 : 13, isV ? 52 : 26, 2, 'center'));
    layers.push(
      makeText(
        'headline',
        'Título principal',
        copy.headline,
        isV ? 8 : 9,
        isV ? 24 : 27,
        isV ? 84 : 82,
        isV ? 18 : 26,
        3,
        isV ? 8.8 : 7.0,
        pairing.headline,
        palette.text,
        'center',
        { uppercase: !isVerse }
      )
    );
    layers.push(makeAccentLine(isV ? 34 : 38, isV ? 70 : 69, isV ? 32 : 24, 4));
    layers.push(
      makeText(
        'subtitle',
        'Subtítulo',
        copy.subtitle,
        isV ? 10 : 18,
        isV ? 73 : 73,
        isV ? 80 : 64,
        9,
        5,
        isV ? 3.3 : 2.2,
        pairing.subtitle,
        palette.muted,
        'center'
      )
    );
    layers.push(
      makeText(
        'location',
        'Rodapé',
        copy.footer,
        isV ? 12 : 22,
        isV ? 84 : 84,
        isV ? 76 : 56,
        5,
        6,
        isV ? 2.2 : 1.45,
        pairing.badge,
        palette.accent,
        'center',
        { uppercase: true, letterSpacingEm: 0.16 }
      )
    );
  }

  const layoutNames: Record<LayoutSkeleton, string> = {
    'centered-solemn': 'Centralizado solene',
    'editorial-left': 'Editorial lateral',
    'framed-minimal': 'Moldura minimalista',
    'impact-band': 'Faixa translúcida',
    'cinema-top-bottom': 'Cinema topo/rodapé',
  };

  const background: StudioBackground =
    usePhoto && photoTheme
      ? {
          kind: 'theme',
          themeId: photoTheme.id,
          solidColor: palette.gradient[0],
          gradientStyle: 'linear',
          gradientAngle: 135,
          gradientColors: palette.gradient,
          gradientAnimated: false,
          mediaId: null,
          mediaFit: 'cover',
          scrimOpacity: 0.48,
          vignetteStrength: 0.58,
          blurPx: 0,
          motionSpeed: 0.85,
        }
      : {
          kind: gradPreset?.kind === 'mesh' ? 'mesh' : 'gradient',
          themeId: palette.themeId,
          solidColor: gradPreset?.colors[0] ?? palette.gradient[0],
          gradientStyle: gradPreset?.style ?? 'linear',
          gradientAngle: gradPreset?.angle ?? 135,
          gradientColors: gradPreset?.colors ?? palette.gradient,
          meshColors: gradPreset?.meshColors,
          gradientAnimated: false,
          mediaId: null,
          mediaFit: 'cover',
          scrimOpacity: 0.2,
          vignetteStrength: 0.52,
          blurPx: 0,
          motionSpeed: 0.85,
        };

  const rawArt: StudioArt = {
    id: baseId,
    name: copy.headline.slice(0, 26),
    category: copy.category,
    format: baseFormat,
    background,
    accentColor: palette.accent,
    defaultDurationSec: 8,
    transition: 'fade',
    layers,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const finalArt =
    format === baseFormat
      ? rawArt
      : {
          ...convertArtFormat(rawArt, format),
          id: baseId,
          name: rawArt.name,
        };

  return {
    art: finalArt,
    layoutName: layoutNames[skeleton],
  };
}
