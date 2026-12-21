import { getArtPages, syncActivePage } from '../lib/studioPages';
import type {
  StudioArt,
  StudioBackground,
  StudioFontFamily,
  StudioLayer,
} from '../types/studio';

export type StudioDesignStyleCategory =
  | 'adoracao'
  | 'editorial'
  | 'conferencia'
  | 'solene'
  | 'natureza'
  | 'minimal';

export const STUDIO_DESIGN_STYLE_CATEGORY_LABELS: Record<StudioDesignStyleCategory, string> = {
  adoracao: 'Adoração',
  editorial: 'Editorial',
  conferencia: 'Conferência',
  solene: 'Solene',
  natureza: 'Natureza',
  minimal: 'Minimalista',
};

export interface StudioDesignStyle {
  id: string;
  name: string;
  category: StudioDesignStyleCategory;
  /** 5 curated tones: [darkBg, darkBg2, lightBg, accent, accent2] */
  colors: [string, string, string, string, string];
  headlineFont: StudioFontFamily;
  subtitleFont: StudioFontFamily;
  badgeFont: StudioFontFamily;
  tags: string[];
}

export const SHUFFLE_VARIANT_LABELS = [
  'Escuro Clássico',
  'Editorial Claro',
  'Acento Vibrante',
  'Contraste Invertido',
] as const;

export const STUDIO_DESIGN_STYLES: StudioDesignStyle[] = [
  {
    id: 'ds-ouro-real',
    name: 'Ouro & Noite',
    category: 'adoracao',
    colors: ['#0c0a09', '#291d12', '#fbf8f1', '#f59e0b', '#fde68a'],
    headlineFont: 'classic',
    subtitleFont: 'lora',
    badgeFont: 'montserrat',
    tags: ['ouro', 'culto', 'gloria', 'elegante'],
  },
  {
    id: 'ds-azul-celestial',
    name: 'Azul Celestial',
    category: 'adoracao',
    colors: ['#050b18', '#132a5e', '#f0f7ff', '#3b82f6', '#93c5fd'],
    headlineFont: 'bebas',
    subtitleFont: 'sans',
    badgeFont: 'montserrat',
    tags: ['azul', 'louvor', 'telao', 'domingo'],
  },
  {
    id: 'ds-palco-violeta',
    name: 'Palco Violeta',
    category: 'adoracao',
    colors: ['#120826', '#3b1578', '#f5f3ff', '#a855f7', '#e9d5ff'],
    headlineFont: 'syne',
    subtitleFont: 'outfit',
    badgeFont: 'mono',
    tags: ['violeta', 'adoracao', 'noite', 'moderno'],
  },
  {
    id: 'ds-cobalto-gelo',
    name: 'Cobalto & Gelo',
    category: 'adoracao',
    colors: ['#071224', '#16386b', '#f8fafc', '#0ea5e9', '#bae6fd'],
    headlineFont: 'outfit',
    subtitleFont: 'sans',
    badgeFont: 'barlow-condensed',
    tags: ['cobalto', 'limpo', 'batismo', 'agua'],
  },
  {
    id: 'ds-papel-areia',
    name: 'Editorial Areia',
    category: 'editorial',
    colors: ['#1c1917', '#44403c', '#f5f0e6', '#b45309', '#d6b48c'],
    headlineFont: 'cormorant',
    subtitleFont: 'lora',
    badgeFont: 'montserrat',
    tags: ['papel', 'bege', 'versiculo', 'devocional'],
  },
  {
    id: 'ds-revista-oliva',
    name: 'Oliva & Creme',
    category: 'editorial',
    colors: ['#152119', '#2d4536', '#f4f5ef', '#65a30d', '#bef264'],
    headlineFont: 'fraunces',
    subtitleFont: 'sans',
    badgeFont: 'outfit',
    tags: ['oliva', 'editorial', 'instagram', 'carrossel'],
  },
  {
    id: 'ds-terracota-quente',
    name: 'Terracota & Linho',
    category: 'editorial',
    colors: ['#26120c', '#5c2818', '#fdf6f0', '#ea580c', '#fdba74'],
    headlineFont: 'dm-serif',
    subtitleFont: 'poppins',
    badgeFont: 'montserrat',
    tags: ['terracota', 'acolhedor', 'familias', 'boas-vindas'],
  },
  {
    id: 'ds-rosa-cha',
    name: 'Chá & Pétala',
    category: 'editorial',
    colors: ['#29131d', '#5c243b', '#fdf2f6', '#e11d48', '#fda4af'],
    headlineFont: 'serif',
    subtitleFont: 'raleway',
    badgeFont: 'montserrat',
    tags: ['mulheres', 'cha', 'elegante', 'rosa'],
  },
  {
    id: 'ds-conferencia-neon',
    name: 'Jovens Elétrico',
    category: 'conferencia',
    colors: ['#09090b', '#1e1b4b', '#f8fafc', '#06b6d4', '#f43f5e'],
    headlineFont: 'archivo-black',
    subtitleFont: 'bricolage',
    badgeFont: 'mono',
    tags: ['jovens', 'conferencia', 'neon', 'glitch'],
  },
  {
    id: 'ds-fogo-avivamento',
    name: 'Fogo & Cobre',
    category: 'conferencia',
    colors: ['#170703', '#521a06', '#fff7ed', '#f97316', '#fde047'],
    headlineFont: 'anton',
    subtitleFont: 'montserrat',
    badgeFont: 'oswald',
    tags: ['fogo', 'avivamento', 'camp', 'impacto'],
  },
  {
    id: 'ds-acampamento-lima',
    name: 'Camp Energia',
    category: 'conferencia',
    colors: ['#0a170e', '#1a3822', '#f7fee7', '#84cc16', '#bef264'],
    headlineFont: 'bricolage',
    subtitleFont: 'poppins',
    badgeFont: 'mono',
    tags: ['camp', 'jovens', 'acampamento', 'lima'],
  },
  {
    id: 'ds-festival-indigo',
    name: 'Índigo & Âmbar',
    category: 'conferencia',
    colors: ['#0f1029', '#2c2e73', '#eef2ff', '#fbbf24', '#818cf8'],
    headlineFont: 'bebas',
    subtitleFont: 'outfit',
    badgeFont: 'montserrat',
    tags: ['congresso', 'evento', 'indigo', 'amarelo'],
  },
  {
    id: 'ds-santa-ceia',
    name: 'Vinho & Aliança',
    category: 'solene',
    colors: ['#140307', '#4c0d1f', '#fff1f2', '#e11d48', '#fda4af'],
    headlineFont: 'classic',
    subtitleFont: 'serif',
    badgeFont: 'raleway',
    tags: ['ceia', 'vinho', 'pascoa', 'cruz'],
  },
  {
    id: 'ds-marfim-bronze',
    name: 'Marfim & Bronze',
    category: 'solene',
    colors: ['#1a1410', '#3d2c20', '#faf6f0', '#b45309', '#fcd34d'],
    headlineFont: 'cormorant',
    subtitleFont: 'lora',
    badgeFont: 'classic',
    tags: ['solene', 'bronze', 'casamento', 'casais'],
  },
  {
    id: 'ds-roxo-quaresma',
    name: 'Púrpura Real',
    category: 'solene',
    colors: ['#170821', '#3d1559', '#faf5ff', '#c084fc', '#f5d0fe'],
    headlineFont: 'dm-serif',
    subtitleFont: 'lora',
    badgeFont: 'montserrat',
    tags: ['purpura', 'oracao', 'jejum', 'solene'],
  },
  {
    id: 'ds-esmeralda-viva',
    name: 'Esmeralda & Luz',
    category: 'natureza',
    colors: ['#041712', '#0b3d30', '#ecfdf5', '#10b981', '#6ee7b7'],
    headlineFont: 'outfit',
    subtitleFont: 'sans',
    badgeFont: 'montserrat',
    tags: ['esmeralda', 'esperanca', 'natureza', 'verde'],
  },
  {
    id: 'ds-amanhecer-pessego',
    name: 'Alvorada Suave',
    category: 'natureza',
    colors: ['#1f1315', '#522930', '#fff5f0', '#fb7185', '#fdba74'],
    headlineFont: 'fraunces',
    subtitleFont: 'poppins',
    badgeFont: 'raleway',
    tags: ['amanhecer', 'ceu', 'suave', 'retiro'],
  },
  {
    id: 'ds-bosque-sereno',
    name: 'Bosque Sereno',
    category: 'natureza',
    colors: ['#0c1c18', '#1e4238', '#f0f7f4', '#14b8a6', '#99f6e4'],
    headlineFont: 'serif',
    subtitleFont: 'sans',
    badgeFont: 'outfit',
    tags: ['bosque', 'paz', 'retiro', 'familia'],
  },
  {
    id: 'ds-oceano-profundo',
    name: 'Oceano Profundo',
    category: 'natureza',
    colors: ['#041521', '#0d3b59', '#f0f9ff', '#0284c7', '#7dd3fc'],
    headlineFont: 'oswald',
    subtitleFont: 'sans',
    badgeFont: 'montserrat',
    tags: ['oceano', 'batismo', 'profundo', 'azul'],
  },
  {
    id: 'ds-preto-branco-editorial',
    name: 'Monocromo Suíço',
    category: 'minimal',
    colors: ['#09090b', '#27272a', '#ffffff', '#18181b', '#a1a1aa'],
    headlineFont: 'outfit',
    subtitleFont: 'sans',
    badgeFont: 'mono',
    tags: ['minimal', 'preto', 'branco', 'clean'],
  },
  {
    id: 'ds-ardosia-azul',
    name: 'Ardósia & Azul',
    category: 'minimal',
    colors: ['#0f172a', '#1e293b', '#f8fafc', '#2563eb', '#93c5fd'],
    headlineFont: 'montserrat',
    subtitleFont: 'sans',
    badgeFont: 'mono',
    tags: ['aviso', 'agenda', 'limpo', 'igreja'],
  },
  {
    id: 'ds-grafite-amarelo',
    name: 'Grafite & Aviso',
    category: 'minimal',
    colors: ['#111827', '#1f2937', '#fefce8', '#eab308', '#fde047'],
    headlineFont: 'barlow-condensed',
    subtitleFont: 'sans',
    badgeFont: 'montserrat',
    tags: ['amarelo', 'alerta', 'aviso', 'destaque'],
  },
  {
    id: 'ds-cafe-creme',
    name: 'Café & Devocional',
    category: 'minimal',
    colors: ['#1f1610', '#453023', '#faf5ef', '#92400e', '#d6b48c'],
    headlineFont: 'abril',
    subtitleFont: 'lora',
    badgeFont: 'montserrat',
    tags: ['cafe', 'devocional', 'biblia', 'manha'],
  },
  {
    id: 'ds-caligrafia-luxo',
    name: 'Convite Clássico',
    category: 'editorial',
    colors: ['#16181f', '#2b3040', '#f9f8f4', '#ca8a04', '#fef08a'],
    headlineFont: 'great-vibes',
    subtitleFont: 'cormorant',
    badgeFont: 'montserrat',
    tags: ['convite', 'casais', 'natal', 'caligrafia'],
  },
];

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return 0.1;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

interface ResolvedStylePalette {
  bg1: string;
  bg2: string;
  bg3: string;
  accent: string;
  textPrimary: string;
  textMuted: string;
  cardBg: string;
  cardBorder: string;
  badgeBg: string;
  badgeText: string;
}

export function resolveShuffledPalette(
  colors: [string, string, string, string, string],
  shuffleStep: number
): ResolvedStylePalette {
  const [dark1, dark2, light, accent, accent2] = colors;
  const step = ((shuffleStep % 4) + 4) % 4;

  let bg1 = dark1;
  let bg2 = dark2;
  let bg3 = dark1;
  let activeAccent = accent;

  if (step === 0) {
    // Escuro Clássico
    bg1 = dark1;
    bg2 = dark2;
    bg3 = dark1;
    activeAccent = accent;
  } else if (step === 1) {
    // Editorial Claro
    bg1 = light;
    bg2 = light;
    bg3 = accent2;
    activeAccent = accent;
  } else if (step === 2) {
    // Acento Vibrante
    bg1 = accent;
    bg2 = dark2;
    bg3 = dark1;
    activeAccent = accent2;
  } else {
    // Contraste Invertido (profundo + acento claro)
    bg1 = dark2;
    bg2 = dark1;
    bg3 = accent;
    activeAccent = accent2;
  }

  const isLightBg = hexLuminance(bg1) > 0.56;
  const isAccentLight = hexLuminance(activeAccent) > 0.58;

  return {
    bg1,
    bg2,
    bg3,
    accent: activeAccent,
    textPrimary: isLightBg ? dark1 : '#ffffff',
    textMuted: isLightBg ? dark2 : accent2,
    cardBg: isLightBg ? '#ffffff' : dark2,
    cardBorder: isLightBg ? dark2 : activeAccent,
    badgeBg: activeAccent,
    badgeText: isAccentLight ? dark1 : '#ffffff',
  };
}

function restyleLayersAndBg(
  background: StudioBackground,
  layers: StudioLayer[],
  palette: ResolvedStylePalette | null,
  fonts: {
    headlineFont: StudioFontFamily;
    subtitleFont: StudioFontFamily;
    badgeFont: StudioFontFamily;
  } | null
): { background: StudioBackground; layers: StudioLayer[] } {
  const nextBg: StudioBackground = palette
    ? {
        ...background,
        kind: background.kind === 'media' ? 'media' : 'gradient',
        solidColor: palette.bg1,
        gradientColors: [palette.bg1, palette.bg2, palette.bg3],
        gradientAngle: 142,
        gradientStyle: 'linear',
        meshColors: [palette.bg1, palette.bg2, palette.accent, palette.bg3],
        overlayColor: palette.accent,
        scrimOpacity:
          background.kind === 'media'
            ? Math.max(0.32, background.scrimOpacity)
            : 0,
      }
    : background;

  // Identify primary headline layer for font & highlight accenting
  const headlineId =
    layers.find((l) => l.guidedRole === 'headline')?.id ??
    [...layers]
      .filter((l) => l.kind === 'text')
      .sort((a, b) => (b.style.fontSizeCqw ?? 0) - (a.style.fontSizeCqw ?? 0))[0]?.id;

  const nextLayers = layers.map((ly) => {
    const nextStyle = { ...ly.style };

    if (fonts) {
      if (ly.kind === 'badge' || ly.guidedRole === 'badge' || ly.kind === 'ticker') {
        nextStyle.fontFamily = fonts.badgeFont;
      } else if (ly.id === headlineId || ly.guidedRole === 'headline') {
        nextStyle.fontFamily = fonts.headlineFont;
      } else if (ly.kind === 'text' || ly.kind === 'agenda' || ly.kind === 'countdown') {
        nextStyle.fontFamily = fonts.subtitleFont;
      }
    }

    if (palette) {
      if (ly.kind === 'text') {
        const isHeadline = ly.id === headlineId || ly.guidedRole === 'headline';
        nextStyle.color = isHeadline ? palette.textPrimary : palette.textMuted;
        if (nextStyle.textGradient) {
          nextStyle.textGradient = [palette.textPrimary, palette.accent];
        }
        if (nextStyle.textEffect && nextStyle.textEffect !== 'none' && nextStyle.textEffect !== 'glitch') {
          nextStyle.textEffectColor = palette.accent;
        }
        if (nextStyle.textHighlightOpacity && nextStyle.textHighlightOpacity > 0) {
          nextStyle.textHighlightColor = palette.accent;
          nextStyle.color = palette.badgeText;
        }
      } else if (ly.kind === 'badge') {
        nextStyle.bgColor = palette.badgeBg;
        nextStyle.color = palette.badgeText;
        nextStyle.borderColor = palette.accent;
      } else if (ly.kind === 'shape') {
        if (ly.style.shapeVariant === 'line') {
          nextStyle.bgColor = palette.accent;
        } else {
          nextStyle.bgColor = palette.cardBg;
          nextStyle.borderColor = palette.cardBorder;
        }
      } else if (ly.kind === 'graphic') {
        nextStyle.color = palette.accent;
        if (nextStyle.graphicGradient) {
          nextStyle.graphicGradient = [palette.accent, palette.textPrimary];
        }
      } else if (ly.kind === 'countdown' || ly.kind === 'agenda' || ly.kind === 'ticker') {
        nextStyle.color = palette.textPrimary;
        nextStyle.accentColor = palette.accent;
        nextStyle.bgColor = palette.cardBg;
        nextStyle.borderColor = palette.cardBorder;
      }
    }

    return { ...ly, style: nextStyle };
  });

  return { background: nextBg, layers: nextLayers };
}

export function applyDesignStyleToArt(
  art: StudioArt,
  style: StudioDesignStyle,
  opts: {
    mode: 'combined' | 'colors' | 'fonts';
    shuffleStep?: number;
    applyAllPages?: boolean;
  }
): StudioArt {
  const palette =
    opts.mode === 'fonts'
      ? null
      : resolveShuffledPalette(style.colors, opts.shuffleStep ?? 0);
  const fonts =
    opts.mode === 'colors'
      ? null
      : {
          headlineFont: style.headlineFont,
          subtitleFont: style.subtitleFont,
          badgeFont: style.badgeFont,
        };

  if (opts.applyAllPages && art.pages && art.pages.length > 1) {
    const pages = getArtPages(art).map((pg) => {
      const styled = restyleLayersAndBg(pg.background, pg.layers, palette, fonts);
      return {
        ...pg,
        background: styled.background,
        layers: styled.layers,
      };
    });
    const active = pages.find((p) => p.id === art.activePageId) ?? pages[0];
    return {
      ...art,
      accentColor: palette?.accent ?? art.accentColor,
      background: active.background,
      layers: active.layers,
      pages,
      activePageId: active.id,
      updatedAt: Date.now(),
    };
  }

  const styled = restyleLayersAndBg(art.background, art.layers, palette, fonts);
  return syncActivePage({
    ...art,
    accentColor: palette?.accent ?? art.accentColor,
    background: styled.background,
    layers: styled.layers,
    updatedAt: Date.now(),
  });
}
