import type { StudioFontFamily, StudioLayer, StudioTextAccentRun } from '../types/studio';

export type StudioTextCaseMode = 'normal' | 'upper' | 'lower' | 'title';

export interface StudioFontPairingPreset {
  id: string;
  label: string;
  sampleTitle: string;
  sampleSub: string;
  titleFont: StudioFontFamily;
  bodyFont: StudioFontFamily;
  titleWeight: 300 | 400 | 500 | 600 | 700 | 800 | 900;
  titleTracking: number;
  titleUpper: boolean;
}

/**
 * Curated offline-ready 1-tap font pairings tailored for worship, conferences & social posts.
 */
export const STUDIO_FONT_PAIRINGS: StudioFontPairingPreset[] = [
  {
    id: 'editorial-sacro',
    label: 'Editorial Sacro',
    sampleTitle: 'Graça',
    sampleSub: 'Culto de Domingo',
    titleFont: 'serif',
    bodyFont: 'sans',
    titleWeight: 700,
    titleTracking: -0.02,
    titleUpper: false,
  },
  {
    id: 'impacto-jovem',
    label: 'Impacto Jovem',
    sampleTitle: 'CHAMA',
    sampleSub: 'Noite de Louvor',
    titleFont: 'bebas',
    bodyFont: 'poppins',
    titleWeight: 700,
    titleTracking: 0.04,
    titleUpper: true,
  },
  {
    id: 'conferencia',
    label: 'Conferência',
    sampleTitle: 'REINO',
    sampleSub: 'Inscrições abertas',
    titleFont: 'monument',
    bodyFont: 'outfit',
    titleWeight: 700,
    titleTracking: 0.02,
    titleUpper: true,
  },
  {
    id: 'classico-solene',
    label: 'Clássico Solene',
    sampleTitle: 'CEIA',
    sampleSub: 'Em memória de Mim',
    titleFont: 'classic',
    bodyFont: 'lora',
    titleWeight: 700,
    titleTracking: 0.08,
    titleUpper: true,
  },
  {
    id: 'moderno-limpo',
    label: 'Moderno Limpo',
    sampleTitle: 'Bem-vindo',
    sampleSub: 'Hoje às 19h',
    titleFont: 'montserrat',
    bodyFont: 'raleway',
    titleWeight: 800,
    titleTracking: -0.01,
    titleUpper: false,
  },
  {
    id: 'poetico-casais',
    label: 'Poético',
    sampleTitle: 'Aliança',
    sampleSub: 'Encontro de Casais',
    titleFont: 'cormorant',
    bodyFont: 'montserrat',
    titleWeight: 600,
    titleTracking: 0.01,
    titleUpper: false,
  },
  {
    id: 'kids-familia',
    label: 'Família & Kids',
    sampleTitle: 'Alegria',
    sampleSub: 'Manhã especial',
    titleFont: 'fredoka',
    bodyFont: 'poppins',
    titleWeight: 700,
    titleTracking: 0,
    titleUpper: false,
  },
  {
    id: 'script-luxo',
    label: 'Manuscrito',
    sampleTitle: 'Paz',
    sampleSub: 'Retiro 2026',
    titleFont: 'script',
    bodyFont: 'outfit',
    titleWeight: 700,
    titleTracking: 0,
    titleUpper: false,
  },
];

const PT_LOWER_WORDS = new Set([
  'a',
  'o',
  'as',
  'os',
  'de',
  'do',
  'da',
  'dos',
  'das',
  'em',
  'no',
  'na',
  'nos',
  'nas',
  'e',
  'ou',
  'por',
  'para',
  'com',
  'sem',
  'um',
  'uma',
  'uns',
  'umas',
]);

function toTitleCasePt(str: string): string {
  const tokens = str.split(/(\s+)/);
  let wordIndex = 0;
  return tokens
    .map((tok) => {
      if (!tok.trim()) return tok;
      const lower = tok.toLocaleLowerCase('pt-BR');
      const isFirst = wordIndex === 0;
      wordIndex += 1;
      if (!isFirst && PT_LOWER_WORDS.has(lower)) return lower;
      return lower.charAt(0).toLocaleUpperCase('pt-BR') + lower.slice(1);
    })
    .join('');
}

/**
 * Transforms layer text casing while preserving existing textAccentRuns indices
 * (UTF-16 offsets stay aligned for Portuguese accented characters).
 */
export function transformTextCasePreservingRuns(
  layer: StudioLayer,
  mode: StudioTextCaseMode
): StudioLayer {
  const raw = layer.text ?? '';
  if (!raw) return layer;

  if (mode === 'upper') {
    return {
      ...layer,
      style: { ...layer.style, uppercase: true },
    };
  }

  let nextText = raw;
  if (mode === 'lower') {
    nextText = raw.toLocaleLowerCase('pt-BR');
  } else if (mode === 'title') {
    nextText = toTitleCasePt(raw);
  } else if (mode === 'normal') {
    let isFirst = true;
    nextText = raw.replace(/\S+/g, (w) => {
      if (isFirst) {
        isFirst = false;
        return w.charAt(0).toLocaleUpperCase('pt-BR') + w.slice(1).toLocaleLowerCase('pt-BR');
      }
      return w.toLocaleLowerCase('pt-BR');
    });
  }

  // Safely remap textAccentRuns if string length ever changed (rare for ß/İ)
  let nextRuns: StudioTextAccentRun[] | undefined = layer.style.textAccentRuns;
  if (nextRuns && nextRuns.length > 0 && nextText.length !== raw.length) {
    const ratio = nextText.length / Math.max(1, raw.length);
    nextRuns = nextRuns.map((run) => ({
      ...run,
      start: Math.max(0, Math.min(nextText.length, Math.round(run.start * ratio))),
      end: Math.max(0, Math.min(nextText.length, Math.round(run.end * ratio))),
    }));
  }

  return {
    ...layer,
    text: nextText,
    style: {
      ...layer.style,
      uppercase: false,
      textAccentRuns: nextRuns,
    },
  };
}

/**
 * Estimates a clean font size in cqw so multi-line text comfortably fits inside
 * the layer's current width & height box without overflowing.
 */
export function computeAutoFitFontSizeCqw(layer: StudioLayer, aspectRatio = 0.8): number {
  const raw = (layer.text ?? '').trim();
  if (!raw) return layer.style.fontSizeCqw ?? 5;

  const lines = raw.split(/\r?\n/);
  const maxLineChars = Math.max(...lines.map((l) => l.length), 1);
  const lineCount = Math.max(lines.length, 1);

  const boxW = Math.max(10, layer.width);
  const boxH = Math.max(5, layer.height) / Math.max(0.4, aspectRatio);
  const lineHeight = Math.max(0.85, layer.style.lineHeight ?? 1.15);
  const tracking = Math.max(-0.05, layer.style.letterSpacingEm ?? 0);
  const charFactor = (layer.style.uppercase ? 0.62 : 0.54) + tracking;

  const fitByWidth = (boxW * 0.92) / Math.max(1, maxLineChars * charFactor);
  const fitByHeight = (boxH * 0.88) / Math.max(1, lineCount * lineHeight);
  const computed = Math.min(fitByWidth, fitByHeight);

  return Math.max(1.6, Math.min(20, Math.round(computed * 10) / 10));
}
