import { STUDIO_FONTS, resolveStudioFontLabel } from '../data/studioFonts';
import type { StudioFontFamily } from '../types/studio';

export interface StudioFontGlyphIssue {
  kind: 'missing-glyphs' | 'dual-case';
  message: string;
  missingChars?: string[];
  fallbackFont?: StudioFontFamily;
  fallbackLabel?: string;
}

const ACCENTS_LOWER = 'áàâãéêíóôõúç';
const ACCENTS_UPPER = 'ÁÀÂÃÉÊÍÓÔÕÚÇ';
const ORDINALS_AND_SYMBOLS = 'ºª•“”–—';

interface FontCoverageSpec {
  missing: Set<string>;
  fallbackFont: StudioFontFamily;
  reason: string;
}

/**
 * Known glyph gaps measured directly from the bundled OTF/TTF cmap tables.
 * Used to prevent silent mid-word font substitution (e.g. Gotham dropping accents/digits,
 * Vogue / Classy Vogue dropping Portuguese diacritics).
 */
const LIMITED_FONT_SPECS: Partial<Record<StudioFontFamily, FontCoverageSpec>> = {
  gotham: {
    missing: new Set([
      ...'0123456789+',
      ...ACCENTS_LOWER,
      ...ACCENTS_UPPER,
      ...ORDINALS_AND_SYMBOLS,
    ]),
    fallbackFont: 'montserrat',
    reason: 'não possui números, acentos nem símbolos (+/•)',
  },
  vogue: {
    missing: new Set([...ACCENTS_LOWER, ...ACCENTS_UPPER, ...ORDINALS_AND_SYMBOLS]),
    fallbackFont: 'dm-serif',
    reason: 'não possui acentos em português',
  },
  'classy-vogue': {
    missing: new Set([...ACCENTS_LOWER, ...ACCENTS_UPPER, ...ORDINALS_AND_SYMBOLS]),
    fallbackFont: 'dm-serif',
    reason: 'não possui acentos em português',
  },
  monument: {
    missing: new Set([...'ºª']),
    fallbackFont: 'unbounded',
    reason: 'não possui ordinais (º / ª)',
  },
  'tusker-4800': {
    missing: new Set([...'ºª']),
    fallbackFont: 'big-shoulders',
    reason: 'não possui ordinais (º / ª)',
  },
  'tusker-narrow': {
    missing: new Set([...'ºª']),
    fallbackFont: 'big-shoulders',
    reason: 'não possui ordinais (º / ª)',
  },
  'tusker-wide': {
    missing: new Set([...'ºª']),
    fallbackFont: 'big-shoulders',
    reason: 'não possui ordinais (º / ª)',
  },
};

function getFontLabel(id: StudioFontFamily): string {
  return STUDIO_FONTS.find((f) => f.id === id)?.label ?? resolveStudioFontLabel(id);
}

function hasMixedCaseWord(text: string): boolean {
  for (const token of text.split(/[\s\n\r/]+/)) {
    const letters = token.replace(/[^a-zA-ZÀ-ÿ]/g, '');
    if (letters.length < 2) continue;
    if (/[A-ZÀ-Ý]/.test(letters) && /[a-zà-ý]/.test(letters)) {
      return true;
    }
  }
  return false;
}

/**
 * Inspects a text layer's font + content and reports either:
 * - missing glyphs that would silently fall back mid-word to a different font, OR
 * - Dirtyline dual-case styling where uppercase (swash) and lowercase (sans) mix inside one word.
 */
export function detectFontGlyphIssue(
  fontFamily: StudioFontFamily | undefined,
  text: string | undefined,
  uppercase?: boolean
): StudioFontGlyphIssue | null {
  if (!fontFamily || !text || !text.trim()) return null;

  const rendered = uppercase ? text.toUpperCase() : text;
  const spec = LIMITED_FONT_SPECS[fontFamily];
  if (spec) {
    const missing = Array.from(
      new Set(Array.from(rendered).filter((ch) => spec.missing.has(ch)))
    );
    if (missing.length > 0) {
      const fontLabel = getFontLabel(fontFamily);
      const fallbackLabel = getFontLabel(spec.fallbackFont);
      return {
        kind: 'missing-glyphs',
        missingChars: missing,
        fallbackFont: spec.fallbackFont,
        fallbackLabel,
        message: `${fontLabel} ${spec.reason} (${missing.slice(0, 6).join(' ')}). Isso mistura fontes na mesma palavra.`,
      };
    }
  }

  if (fontFamily === 'dirtyline' && !uppercase && hasMixedCaseWord(text)) {
    return {
      kind: 'dual-case',
      fallbackFont: 'dm-serif',
      fallbackLabel: getFontLabel('dm-serif'),
      message:
        'Dirtyline alterna estilo cursivo (maiúsculas) e sem serifa (minúsculas) na mesma palavra.',
    };
  }

  return null;
}
