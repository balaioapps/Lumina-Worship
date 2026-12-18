import type { BibleTranslation } from '../types/worship';

export interface BibleTranslationMeta {
  id: BibleTranslation;
  label: string;
  full: string;
  primary: boolean;
}

export const BIBLE_TRANSLATIONS: BibleTranslationMeta[] = [
  { id: 'NVI', label: 'NVI', full: 'Nova Versão Internacional', primary: true },
  { id: 'ARA', label: 'ARA', full: 'Almeida Revista e Atualizada', primary: true },
  { id: 'NTLH', label: 'NTLH', full: 'Nova Tradução na Linguagem de Hoje', primary: true },
  { id: 'ACF', label: 'ACF', full: 'Almeida Corrigida Fiel', primary: true },
  { id: 'ARC', label: 'ARC', full: 'Almeida Revista e Corrigida', primary: true },
  { id: 'NVT', label: 'NVT', full: 'Nova Versão Transformadora', primary: true },
  { id: 'NAA', label: 'NAA', full: 'Nova Almeida Atualizada', primary: true },
  { id: 'KJA', label: 'KJA', full: 'King James Atualizada', primary: false },
  { id: 'A21', label: 'A21', full: 'Almeida Século 21', primary: false },
  { id: 'NBV', label: 'NBV', full: 'Nova Bíblia Viva', primary: false },
  { id: 'VFL', label: 'VFL', full: 'Versão Fácil de Ler', primary: false },
  { id: 'MSG', label: 'MSG', full: 'Bíblia A Mensagem', primary: false },
  { id: 'TB', label: 'TB', full: 'Tradução Brasileira', primary: false },
  { id: 'OL', label: 'OL', full: 'O Livro', primary: false },
  { id: 'CNBB', label: 'CNBB', full: 'Bíblia CNBB', primary: false },
];

export const PRIMARY_BIBLE_TRANSLATIONS = BIBLE_TRANSLATIONS.filter((t) => t.primary);
export const EXTRA_BIBLE_TRANSLATIONS = BIBLE_TRANSLATIONS.filter((t) => !t.primary);

const TRANSLATION_SET = new Set<string>(BIBLE_TRANSLATIONS.map((t) => t.id));

const TRANSLATION_ALIASES: Record<string, BibleTranslation> = {
  NVIPT: 'NVI',
  ACF11: 'ACF',
  ARC09: 'ARC',
  BKJ: 'KJA',
  BKJ1611: 'KJA',
  ALM21: 'A21',
  AS21: 'A21',
  NBV07: 'NBV',
  MENS: 'MSG',
  TB10: 'TB',
};

export function normalizeBibleTranslation(
  raw: unknown,
  fallback: BibleTranslation = 'NVI'
): BibleTranslation {
  const key = String(raw ?? '')
    .trim()
    .toUpperCase();
  if (!key) return fallback;
  if (TRANSLATION_SET.has(key)) return key as BibleTranslation;
  if (TRANSLATION_ALIASES[key]) return TRANSLATION_ALIASES[key];
  return fallback;
}
