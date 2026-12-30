import type { EmetInterlinearWord } from './emetDataLoader';

const RAW_OBJ_MARKER = /^(?:\[?\s*obj\.?\s*\]?|\(?\s*obj\.?\s*\)?|—|-)$/i;

/**
 * Normalizes grammatical direct-object markers in full-card interlinear view
 * (e.g., raw Hebrew direct object marker "obj" -> "obj. dir.").
 */
export function formatFullModeGloss(rawGloss: string): string {
  const clean = (rawGloss || '').trim();
  if (!clean) return '—';
  if (/^(?:\[?\s*obj\.?\s*\]?|\(?\s*obj\.?\s*\)?)$/i.test(clean)) {
    return 'obj. dir.';
  }
  return clean.replace(/\bobj\b(?!\.)/gi, 'obj. dir.');
}

/**
 * Formats a gloss token for continuous compact reading, omitting standalone
 * untranslatable direct-object markers ("obj") so the literal flow reads cleanly.
 */
export function formatCompactGloss(rawGloss: string): string {
  const clean = (rawGloss || '').trim();
  if (!clean || RAW_OBJ_MARKER.test(clean)) return '';
  return clean.replace(/\s*\(\s*obj\.?\s*\)\s*/gi, ' ').trim();
}

export interface CompactInterlinearToken {
  word: EmetInterlinearWord;
  fullGloss: string;
  compactGloss: string;
}

export function buildCompactInterlinearTokens(
  words: EmetInterlinearWord[]
): CompactInterlinearToken[] {
  return words.map((word) => ({
    word,
    fullGloss: formatFullModeGloss(word.glossPt),
    compactGloss: formatCompactGloss(word.glossPt),
  }));
}

export function buildCompactCopyAnalysis(params: {
  reference: string;
  translationLabel: string;
  verseText: string;
  words: EmetInterlinearWord[];
  isHebrew: boolean;
}): string {
  const { reference, translationLabel, verseText, words, isHebrew } = params;
  const originalLine = words.map((w) => w.originalText).join(' ');
  const translitLine = words
    .map((w) => w.transliteration)
    .filter(Boolean)
    .join(' ');
  const literalLine = words
    .map((w) => formatCompactGloss(w.glossPt))
    .filter(Boolean)
    .join(' ');

  const lines = [
    `${reference} (${isHebrew ? 'Hebraico · AT' : 'Grego · NT'})`,
    `Original: ${originalLine}`,
  ];
  if (translitLine) lines.push(`Transliteração: ${translitLine}`);
  if (literalLine) lines.push(`Literal: ${literalLine}`);
  if (verseText) lines.push(`${translationLabel}: ${verseText}`);
  return lines.join('\n');
}
