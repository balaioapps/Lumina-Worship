export type GrammarCategory =
  | 'VERB'
  | 'NOUN'
  | 'PROPER_NOUN'
  | 'ADJECTIVE'
  | 'ADVERB'
  | 'PRONOUN'
  | 'PREPOSITION'
  | 'CONJUNCTION'
  | 'PARTICLE'
  | 'ARTICLE'
  | 'INTERJECTION'
  | 'OTHER';

export interface GrammarMeta {
  category: GrammarCategory;
  label: string;
  /** Tailwind classes for subtle tinted border/label supporting Light & Dark */
  cardClass: string;
  tagClass: string;
}

const GRAMMAR_STYLES: Record<GrammarCategory, Omit<GrammarMeta, 'category'>> = {
  VERB: {
    label: 'Verbo',
    cardClass: 'border-amber-500/35 bg-amber-500/[0.06] dark:border-amber-400/30 dark:bg-amber-400/[0.07]',
    tagClass: 'text-amber-800 dark:text-amber-300',
  },
  NOUN: {
    label: 'Substantivo',
    cardClass: 'border-sky-500/35 bg-sky-500/[0.06] dark:border-sky-400/30 dark:bg-sky-400/[0.07]',
    tagClass: 'text-sky-800 dark:text-sky-300',
  },
  PROPER_NOUN: {
    label: 'Nome Próprio',
    cardClass: 'border-indigo-500/35 bg-indigo-500/[0.06] dark:border-indigo-400/30 dark:bg-indigo-400/[0.07]',
    tagClass: 'text-indigo-800 dark:text-indigo-300',
  },
  ADJECTIVE: {
    label: 'Adjetivo',
    cardClass: 'border-emerald-500/35 bg-emerald-500/[0.06] dark:border-emerald-400/30 dark:bg-emerald-400/[0.07]',
    tagClass: 'text-emerald-800 dark:text-emerald-300',
  },
  ADVERB: {
    label: 'Advérbio',
    cardClass: 'border-teal-500/35 bg-teal-500/[0.06] dark:border-teal-400/30 dark:bg-teal-400/[0.07]',
    tagClass: 'text-teal-800 dark:text-teal-300',
  },
  PRONOUN: {
    label: 'Pronome',
    cardClass: 'border-violet-500/35 bg-violet-500/[0.05] dark:border-violet-400/25 dark:bg-violet-400/[0.06]',
    tagClass: 'text-violet-800 dark:text-violet-300',
  },
  PREPOSITION: {
    label: 'Preposição',
    cardClass: 'border-stone-400/35 bg-stone-500/[0.04] dark:border-stone-500/25 dark:bg-stone-500/[0.05]',
    tagClass: 'text-stone-700 dark:text-stone-300',
  },
  CONJUNCTION: {
    label: 'Conjunção',
    cardClass: 'border-stone-400/35 bg-stone-500/[0.04] dark:border-stone-500/25 dark:bg-stone-500/[0.05]',
    tagClass: 'text-stone-700 dark:text-stone-300',
  },
  PARTICLE: {
    label: 'Partícula',
    cardClass: 'border-stone-400/35 bg-stone-500/[0.04] dark:border-stone-500/25 dark:bg-stone-500/[0.05]',
    tagClass: 'text-stone-600 dark:text-stone-400',
  },
  ARTICLE: {
    label: 'Artigo',
    cardClass: 'border-stone-300/60 bg-stone-500/[0.03] dark:border-stone-600/30 dark:bg-stone-500/[0.04]',
    tagClass: 'text-stone-600 dark:text-stone-400',
  },
  INTERJECTION: {
    label: 'Interjeição',
    cardClass: 'border-rose-500/35 bg-rose-500/[0.06] dark:border-rose-400/30 dark:bg-rose-400/[0.07]',
    tagClass: 'text-rose-800 dark:text-rose-300',
  },
  OTHER: {
    label: 'Termo',
    cardClass: 'border-studio-border bg-studio-surface',
    tagClass: 'text-studio-muted',
  },
};

export function resolveGrammarCategory(morphCode: string): GrammarCategory {
  const clean = (morphCode || '').trim();
  if (!clean || clean === '-') return 'OTHER';

  // Hebrew OSM / WLC morphological tags (e.g. "HVqp3ms", "HNcmsc", "HR/Ncfsa")
  if (/^[HA]/.test(clean) && !/^(ADV|A-|A$)/.test(clean)) {
    const body = clean.replace(/^[HA]/, '').split('/').pop() ?? '';
    const lead = body.charAt(0);
    switch (lead) {
      case 'V':
        return 'VERB';
      case 'N':
        return body.charAt(1) === 'p' ? 'PROPER_NOUN' : 'NOUN';
      case 'A':
        return 'ADJECTIVE';
      case 'D':
        return 'ADVERB';
      case 'P':
        return 'PRONOUN';
      case 'R':
        return 'PREPOSITION';
      case 'C':
        return 'CONJUNCTION';
      case 'T':
        return body.charAt(1) === 'd' ? 'ARTICLE' : 'PARTICLE';
      case 'S':
        return 'PRONOUN';
    }
  }

  // Greek Robinson morphological tags (e.g. "N-DSF", "V-AAI-3S", "PREP", "CONJ")
  const primary = clean.split('+')[0].trim().split('=')[0];
  const parts = primary.toUpperCase().split('-');
  const pos = parts[0] ?? '';
  switch (pos) {
    case 'V':
      return 'VERB';
    case 'N': {
      const tail = parts[2] ?? '';
      if (tail === 'P' || tail === 'L' || tail === 'PG' || tail === 'LG' || parts[1] === 'PRI') {
        return 'PROPER_NOUN';
      }
      return 'NOUN';
    }
    case 'A':
      return 'ADJECTIVE';
    case 'ADV':
      return 'ADVERB';
    case 'T':
      return 'ARTICLE';
    case 'PREP':
      return 'PREPOSITION';
    case 'CONJ':
    case 'COND':
      return 'CONJUNCTION';
    case 'PRT':
      return 'PARTICLE';
    case 'INJ':
      return 'INTERJECTION';
    case 'P':
    case 'R':
    case 'D':
    case 'C':
    case 'F':
    case 'S':
    case 'K':
    case 'I':
    case 'X':
    case 'Q':
      return 'PRONOUN';
    default:
      return 'OTHER';
  }
}

export function getGrammarMeta(morphCode: string): GrammarMeta {
  const category = resolveGrammarCategory(morphCode);
  return { category, ...GRAMMAR_STYLES[category] };
}

export function isKeyLexicalMorph(morphCode: string): boolean {
  const cat = resolveGrammarCategory(morphCode);
  return (
    cat === 'VERB' ||
    cat === 'NOUN' ||
    cat === 'PROPER_NOUN' ||
    cat === 'ADJECTIVE' ||
    cat === 'ADVERB'
  );
}

const GREEK_CASE_MAP: Record<string, string> = {
  N: 'Nominativo',
  G: 'Genitivo',
  D: 'Dativo',
  A: 'Acusativo',
  V: 'Vocativo',
};
const GREEK_NUM_MAP: Record<string, string> = { S: 'Singular', P: 'Plural' };
const GREEK_GEN_MAP: Record<string, string> = { M: 'Masculino', F: 'Feminino', N: 'Neutro' };
const GREEK_TENSE_MAP: Record<string, string> = {
  P: 'Presente',
  I: 'Imperfeito',
  F: 'Futuro',
  A: 'Aoristo',
  R: 'Perfeito',
  L: 'Mais-que-perfeito',
};
const GREEK_VOICE_MAP: Record<string, string> = {
  A: 'Ativa',
  M: 'Média',
  P: 'Passiva',
  E: 'Média/Passiva',
};
const GREEK_MOOD_MAP: Record<string, string> = {
  I: 'Indicativo',
  S: 'Subjuntivo',
  O: 'Optativo',
  M: 'Imperativo',
  N: 'Infinitivo',
  P: 'Particípio',
};

export function decodeMorphSummary(code: string): string {
  const clean = (code || '').trim();
  if (!clean || clean === '-') return 'Sem análise morfológica';
  const meta = getGrammarMeta(clean);

  // Brief Greek Robinson decode
  const primary = clean.split('+')[0].trim().split('=')[0].toUpperCase();
  const parts = primary.split('-');
  if (parts[0] === 'V' && parts[1] && parts[1].length >= 3) {
    const t = GREEK_TENSE_MAP[parts[1][0]];
    const v = GREEK_VOICE_MAP[parts[1][1]];
    const m = GREEK_MOOD_MAP[parts[1][2]];
    const extras = [t, v, m].filter(Boolean);
    if (extras.length > 0) return `${meta.label} · ${extras.join(', ')}`;
  }
  if ((parts[0] === 'N' || parts[0] === 'A' || parts[0] === 'T') && parts[1]?.length === 3) {
    const c = GREEK_CASE_MAP[parts[1][0]];
    const n = GREEK_NUM_MAP[parts[1][1]];
    const g = GREEK_GEN_MAP[parts[1][2]];
    const extras = [c, n, g].filter(Boolean);
    if (extras.length > 0) return `${meta.label} · ${extras.join(', ')}`;
  }
  return `${meta.label} (${clean})`;
}
