import { BIBLE_BOOKS, formatBibleReferenceLabel, getBibleBookById } from '../data/bibleBooks';
import {
  EMET_TRANSLATIONS,
  ensureBibleLoaded,
  getLoadedBibleFlat,
  getLoadedEmetRangeText,
  mapEmetToLuminaTranslation,
  type EmetTranslationId,
} from './emetDataLoader';
import { isLikelyHallucination } from './autoListenMatcher';
import type { SuggestedVerse } from '../types/worship';

const PT_STOPWORDS = new Set([
  'o', 'a', 'os', 'as', 'e', 'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas',
  'um', 'uma', 'uns', 'umas', 'que', 'se', 'te', 'me', 'lhe', 'lhes', 'ao', 'aos', 'ou', 'por',
  'pelo', 'pela', 'pelos', 'pelas', 'com', 'sem', 'para', 'pra', 'pro', 'mas', 'porem', 'contudo',
  'pois', 'porque', 'como', 'quando', 'onde', 'quem', 'qual', 'quais', 'isso', 'isto', 'aquilo',
  'este', 'esta', 'estes', 'estas', 'esse', 'essa', 'esses', 'essas', 'aquele', 'aquela',
  'ele', 'ela', 'eles', 'elas', 'eu', 'tu', 'vos', 'nos', 'meu', 'minha', 'teu', 'tua',
  'seu', 'sua', 'seus', 'suas', 'nosso', 'nossa', 'vosso', 'vossa', 'foi', 'era', 'sao', 'ser',
  'esta', 'estao', 'estava', 'estavam', 'vai', 'vao', 'tem', 'tinha', 'ter', 'ja', 'tambem',
  'mais', 'muito', 'muita', 'toda', 'todo', 'todos', 'todas', 'tudo', 'nada', 'nem', 'sim',
  'sobre', 'entre', 'ate', 'assim', 'aqui', 'ali', 'la', 'entao', 'pois', 'so', 'nao', 'num', 'numa',
]);

// High-frequency biblical words that should not drive inverted index candidate scans,
// though they still contribute lightly to final verse verification scoring.
const HIGH_FREQ_MAX_DF = 2200;

function normalizeVerseText(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeContent(norm: string): string[] {
  if (!norm) return [];
  const raw = norm.split(' ');
  const out: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const t = raw[i];
    if (t.length < 3) continue;
    if (PT_STOPWORDS.has(t)) continue;
    out.push(t);
  }
  return out;
}

function extractBigrams(tokens: string[]): Set<string> {
  const set = new Set<string>();
  for (let i = 0; i < tokens.length - 1; i++) {
    set.add(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return set;
}

function maxContiguousWordRun(queryWords: string[], targetWords: string[]): number {
  if (queryWords.length === 0 || targetWords.length === 0) return 0;
  let best = 0;
  for (let i = 0; i < queryWords.length; i++) {
    for (let j = 0; j < targetWords.length; j++) {
      if (queryWords[i] !== targetWords[j]) continue;
      let run = 1;
      while (
        i + run < queryWords.length &&
        j + run < targetWords.length &&
        queryWords[i + run] === targetWords[j + run]
      ) {
        run += 1;
      }
      if (run > best) best = run;
    }
  }
  return best;
}

// ============================================================================
// 1. Portuguese Spoken Biblical Reference Parser
// ============================================================================

const PT_UNITS: Record<string, number> = {
  um: 1, uma: 1,
  dois: 2, duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6, meia: 6,
  sete: 7,
  oito: 8,
  nove: 9,
  dez: 10,
  onze: 11,
  doze: 12,
  treze: 13,
  catorze: 14, quatorze: 14,
  quinze: 15,
  dezesseis: 16, dezasseis: 16,
  dezessete: 17, dezassete: 17,
  dezoito: 18,
  dezenove: 19, dezanove: 19,
};

const PT_TENS: Record<string, number> = {
  vinte: 20,
  trinta: 30,
  quarenta: 40,
  cinquenta: 50,
  sessenta: 60,
  setenta: 70,
  oitenta: 80,
  noventa: 90,
};

const PT_HUNDREDS: Record<string, number> = {
  cem: 100,
  cento: 100,
  duzentos: 200,
};

const ORDINAL_PREFIX: Record<string, '1' | '2' | '3'> = {
  '1': '1', '1a': '1', '1o': '1', primeiro: '1', primeira: '1',
  '2': '2', '2a': '2', '2o': '2', segundo: '2', segunda: '2',
  '3': '3', '3a': '3', '3o': '3', terceiro: '3', terceira: '3',
  i: '1', ii: '2', iii: '3',
};

const SPOKEN_BOOK_ALIASES: Array<{ phrases: string[]; bookId: number }> = [
  { phrases: ['atos dos apostolos', 'atos'], bookId: 44 },
  { phrases: ['cantico dos canticos', 'cantares de salomao', 'canticos', 'cantares'], bookId: 22 },
  { phrases: ['lamentacoes de jeremias', 'lamentacoes'], bookId: 25 },
  { phrases: ['genesis'], bookId: 1 },
  { phrases: ['exodo'], bookId: 2 },
  { phrases: ['levitico'], bookId: 3 },
  { phrases: ['numeros'], bookId: 4 },
  { phrases: ['deuteronomio'], bookId: 5 },
  { phrases: ['josue'], bookId: 6 },
  { phrases: ['juizes'], bookId: 7 },
  { phrases: ['rute'], bookId: 8 },
  { phrases: ['1 samuel'], bookId: 9 },
  { phrases: ['2 samuel'], bookId: 10 },
  { phrases: ['1 reis'], bookId: 11 },
  { phrases: ['2 reis'], bookId: 12 },
  { phrases: ['1 cronicas'], bookId: 13 },
  { phrases: ['2 cronicas'], bookId: 14 },
  { phrases: ['esdras'], bookId: 15 },
  { phrases: ['neemias'], bookId: 16 },
  { phrases: ['ester'], bookId: 17 },
  { phrases: ['salmos', 'salmo'], bookId: 19 },
  { phrases: ['proverbios', 'proverbio'], bookId: 20 },
  { phrases: ['eclesiastes'], bookId: 21 },
  { phrases: ['isaias'], bookId: 23 },
  { phrases: ['jeremias'], bookId: 24 },
  { phrases: ['ezequiel'], bookId: 26 },
  { phrases: ['daniel'], bookId: 27 },
  { phrases: ['oseias'], bookId: 28 },
  { phrases: ['joel'], bookId: 29 },
  { phrases: ['amos'], bookId: 30 },
  { phrases: ['obadias'], bookId: 31 },
  { phrases: ['jonas'], bookId: 32 },
  { phrases: ['miqueias'], bookId: 33 },
  { phrases: ['naum'], bookId: 34 },
  { phrases: ['habacuque'], bookId: 35 },
  { phrases: ['sofonias'], bookId: 36 },
  { phrases: ['ageu'], bookId: 37 },
  { phrases: ['zacarias'], bookId: 38 },
  { phrases: ['malaquias'], bookId: 39 },
  { phrases: ['mateus'], bookId: 40 },
  { phrases: ['marcos'], bookId: 41 },
  { phrases: ['lucas'], bookId: 42 },
  { phrases: ['joao'], bookId: 43 },
  { phrases: ['romanos'], bookId: 45 },
  { phrases: ['1 corintios'], bookId: 46 },
  { phrases: ['2 corintios'], bookId: 47 },
  { phrases: ['galatas'], bookId: 48 },
  { phrases: ['efesios'], bookId: 49 },
  { phrases: ['filipenses'], bookId: 50 },
  { phrases: ['colossenses'], bookId: 51 },
  { phrases: ['1 tessalonicenses'], bookId: 52 },
  { phrases: ['2 tessalonicenses'], bookId: 53 },
  { phrases: ['1 timoteo'], bookId: 54 },
  { phrases: ['2 timoteo'], bookId: 55 },
  { phrases: ['tito'], bookId: 56 },
  { phrases: ['filemom', 'filemon'], bookId: 57 },
  { phrases: ['hebreus'], bookId: 58 },
  { phrases: ['tiago'], bookId: 59 },
  { phrases: ['1 pedro'], bookId: 60 },
  { phrases: ['2 pedro'], bookId: 61 },
  { phrases: ['1 joao'], bookId: 62 },
  { phrases: ['2 joao'], bookId: 63 },
  { phrases: ['3 joao'], bookId: 64 },
  { phrases: ['judas'], bookId: 65 },
  { phrases: ['apocalipse', 'revelacao'], bookId: 66 },
];

// Expand with abbreviations from BIBLE_BOOKS so shorthand like "Rm 8 28" works too
const BOOK_LOOKUP_ENTRIES: Array<{ tokens: string[]; bookId: number }> = [];
for (const entry of SPOKEN_BOOK_ALIASES) {
  for (const phrase of entry.phrases) {
    BOOK_LOOKUP_ENTRIES.push({ tokens: phrase.split(' '), bookId: entry.bookId });
  }
}
for (const b of BIBLE_BOOKS) {
  if (b.id === 18) continue; // "Jó" handled with accent disambiguation below
  const cleanName = normalizeVerseText(b.name);
  if (cleanName && !BOOK_LOOKUP_ENTRIES.some((e) => e.tokens.join(' ') === cleanName)) {
    BOOK_LOOKUP_ENTRIES.push({ tokens: cleanName.split(' '), bookId: b.id });
  }
  for (const alias of b.aliases) {
    const na = normalizeVerseText(alias);
    if (na.length >= 2 && !BOOK_LOOKUP_ENTRIES.some((e) => e.tokens.join(' ') === na)) {
      // Avoid ambiguous short words matching normal Portuguese speech ("em", "os", "at", "na", "ao", "as")
      if (['at', 'na', 'os', 'as', 'em', 'am', 'ed', 'et', 'is', 'jo', 'ag'].includes(na)) {
        continue;
      }
      BOOK_LOOKUP_ENTRIES.push({ tokens: na.split(' '), bookId: b.id });
    }
  }
}
// Longest phrases first for greedy match ("1 joao" before "joao", "atos dos apostolos" before "atos")
BOOK_LOOKUP_ENTRIES.sort((a, b) => b.tokens.length - a.tokens.length || b.tokens.join('').length - a.tokens.join('').length);

function replaceWrittenNumbersWithDigits(raw: string): string {
  // Handle numeric colon/dot/comma separators first while preserving "jó" accent check outside
  let s = raw
    .replace(/(\d{1,3})\s*[:.,]\s*(\d{1,3})/g, '$1 : $2')
    .replace(/(\d{1,3})\s*[-–]\s*(\d{1,3})/g, '$1 - $2')
    .replace(/[ºª]/g, (m) => (m === 'ª' ? 'a' : 'o'));

  // Remove punctuation except colons & hyphens used as chapter:verse / range markers
  s = s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9:\-\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!s) return '';
  const words = s.split(' ');
  const out: string[] = [];

  let i = 0;
  while (i < words.length) {
    const w = words[i];
    // Handle ordinals ONLY right before a numbered book name (e.g. "primeira corintios", "segundo samuel")
    if (ORDINAL_PREFIX[w] && i + 1 < words.length) {
      const nextW = words[i + 1];
      if (
        ['samuel', 'reis', 'cronicas', 'corintios', 'tessalonicenses', 'timoteo', 'pedro', 'joao', 'sm', 'rs', 'cr', 'co', 'ts', 'tm', 'pe', 'jo'].includes(nextW)
      ) {
        out.push(ORDINAL_PREFIX[w]);
        i += 1;
        continue;
      }
    }

    // Parse composite Portuguese cardinal number ("cento e dezenove", "vinte e tres", "quatro")
    let numVal: number | null = null;
    let consumed = 0;

    if (PT_HUNDREDS[w] !== undefined) {
      numVal = PT_HUNDREDS[w];
      consumed = 1;
      let j = i + 1;
      if (words[j] === 'e') j += 1;
      if (PT_TENS[words[j]] !== undefined) {
        numVal += PT_TENS[words[j]];
        consumed = j - i + 1;
        let k = j + 1;
        if (words[k] === 'e') k += 1;
        if (PT_UNITS[words[k]] !== undefined && PT_UNITS[words[k]] < 10) {
          numVal += PT_UNITS[words[k]];
          consumed = k - i + 1;
        }
      } else if (PT_UNITS[words[j]] !== undefined) {
        numVal += PT_UNITS[words[j]];
        consumed = j - i + 1;
      }
    } else if (PT_TENS[w] !== undefined) {
      numVal = PT_TENS[w];
      consumed = 1;
      let j = i + 1;
      if (words[j] === 'e') j += 1;
      if (PT_UNITS[words[j]] !== undefined && PT_UNITS[words[j]] < 10) {
        numVal += PT_UNITS[words[j]];
        consumed = j - i + 1;
      }
    } else if (PT_UNITS[w] !== undefined) {
      // Avoid converting casual "um/uma" article into digit 1 unless preceded by chapter/verse/range context or followed by digits
      const prev = out[out.length - 1] ?? '';
      const next = words[i + 1] ?? '';
      const isArticleContext =
        (w === 'um' || w === 'uma') &&
        !/^(capitulo|cap|verso|versiculo|versiculos|versos|v|vs|:|-|a|ate|\d+)$/.test(prev) &&
        !/^(a|ate|-|:|verso|versiculo|\d+)$/.test(next);
      if (!isArticleContext) {
        numVal = PT_UNITS[w];
        consumed = 1;
      }
    }

    if (numVal !== null && consumed > 0) {
      out.push(String(numVal));
      i += consumed;
      continue;
    }

    out.push(w);
    i += 1;
  }

  return out.join(' ');
}

export interface ParsedSpokenReference {
  bookId: number;
  bookName: string;
  bookAbbrev: string;
  chapter: number;
  startVerse: number;
  endVerse: number;
  hasExplicitVerse: boolean;
  confidence: number;
}

const SINGLE_CHAPTER_BOOKS = new Set([31, 57, 63, 64, 65]);

export function parseSpokenBibleReference(rawTranscript: string): ParsedSpokenReference | null {
  const cleaned = rawTranscript.trim();
  if (!cleaned || isLikelyHallucination(cleaned)) return null;

  // Detect explicit accented "Jó" (Job) before accent stripping
  const explicitJobMatch = cleaned.match(
    /(?:^|[^\p{L}])(?:livro\s+de\s+)?j[óò]\s+(.+)$/iu
  );

  const normalizedWithDigits = replaceWrittenNumbersWithDigits(cleaned);
  if (!normalizedWithDigits) return null;
  const tokens = normalizedWithDigits.split(' ').filter(Boolean);

  if (explicitJobMatch) {
    const jobTailTokens = replaceWrittenNumbersWithDigits(explicitJobMatch[1])
      .split(' ')
      .filter(Boolean);
    let cursor = 0;
    let sawChapterWord = false;
    let sawVerseWord = false;
    while (cursor < jobTailTokens.length && /^(capitulo|cap|no|em|na|de|do)$/.test(jobTailTokens[cursor])) {
      if (jobTailTokens[cursor] === 'capitulo' || jobTailTokens[cursor] === 'cap') sawChapterWord = true;
      cursor += 1;
    }
    const ch = /^\d{1,3}$/.test(jobTailTokens[cursor] ?? '') ? Number(jobTailTokens[cursor]) : NaN;
    if (Number.isFinite(ch) && ch >= 1 && ch <= 42) {
      cursor += 1;
      while (
        cursor < jobTailTokens.length &&
        /^(versiculo|versiculos|verso|versos|v|vs|e|:|ponto|virgula)$/.test(jobTailTokens[cursor])
      ) {
        if (/^(versiculo|versiculos|verso|versos|v|vs|:)$/.test(jobTailTokens[cursor])) {
          sawVerseWord = true;
        }
        cursor += 1;
      }
      let sv: number | null = null;
      let ev: number | null = null;
      if (cursor < jobTailTokens.length && /^\d{1,3}$/.test(jobTailTokens[cursor])) {
        const candidateSv = Number(jobTailTokens[cursor]);
        if (candidateSv >= 1 && candidateSv <= 200) {
          sv = candidateSv;
          cursor += 1;
          if (
            cursor + 1 < jobTailTokens.length &&
            /^(a|ate|-|ao)$/.test(jobTailTokens[cursor]) &&
            /^\d{1,3}$/.test(jobTailTokens[cursor + 1])
          ) {
            const candidateEv = Number(jobTailTokens[cursor + 1]);
            if (candidateEv >= sv && candidateEv <= Math.min(200, sv + 12)) {
              ev = candidateEv;
            }
          }
        }
      }
      const book = getBibleBookById(18);
      return {
        bookId: 18,
        bookName: book.name,
        bookAbbrev: book.abbrev,
        chapter: ch,
        startVerse: sv ?? 1,
        endVerse: ev ?? sv ?? 1,
        hasExplicitVerse: sv !== null,
        confidence: sv !== null ? (sawVerseWord || sawChapterWord ? 0.96 : 0.91) : 0.78,
      };
    }
  }

  // Scan every token position for a book match followed by chapter [and optional verse/range]
  for (let i = 0; i < tokens.length; i++) {
    let matchedBookId: number | null = null;
    let bookLen = 0;

    for (const entry of BOOK_LOOKUP_ENTRIES) {
      if (i + entry.tokens.length >= tokens.length) continue;
      let ok = true;
      for (let k = 0; k < entry.tokens.length; k++) {
        if (tokens[i + k] !== entry.tokens[k]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        matchedBookId = entry.bookId;
        bookLen = entry.tokens.length;
        break;
      }
    }

    if (matchedBookId === null) continue;

    // Require book mention to not be glued inside weird context, and grab numbers immediately following
    let cursor = i + bookLen;
    // Skip optional filler "capitulo" / "cap" / "salmo" / "verso"
    let sawChapterWord = false;
    let sawVerseWord = false;
    while (cursor < tokens.length && /^(capitulo|cap|salmo|no|em|na|de|do)$/.test(tokens[cursor])) {
      if (tokens[cursor] === 'capitulo' || tokens[cursor] === 'cap') sawChapterWord = true;
      cursor += 1;
    }

    if (SINGLE_CHAPTER_BOOKS.has(matchedBookId)) {
      if (/^(versiculo|versiculos|verso|versos|v|vs)$/.test(tokens[cursor] ?? '')) {
        sawVerseWord = true;
        cursor += 1;
      }
      const firstNum = /^\d{1,3}$/.test(tokens[cursor] ?? '') ? Number(tokens[cursor]) : NaN;
      if (!Number.isFinite(firstNum) || firstNum < 1 || firstNum > 60) continue;
      cursor += 1;
      let endVerse = firstNum;
      if (cursor + 1 < tokens.length && /^(a|ate|-)$/.test(tokens[cursor]) && /^\d{1,3}$/.test(tokens[cursor + 1])) {
        const candidateEnd = Number(tokens[cursor + 1]);
        if (candidateEnd >= firstNum && candidateEnd <= 200) endVerse = candidateEnd;
      }
      const book = getBibleBookById(matchedBookId);
      return {
        bookId: matchedBookId,
        bookName: book.name,
        bookAbbrev: book.abbrev,
        chapter: 1,
        startVerse: firstNum,
        endVerse,
        hasExplicitVerse: true,
        confidence: sawVerseWord ? 0.95 : 0.88,
      };
    }

    const chapter = /^\d{1,3}$/.test(tokens[cursor] ?? '') ? Number(tokens[cursor]) : NaN;
    if (!Number.isFinite(chapter)) continue;
    const book = getBibleBookById(matchedBookId);
    if (chapter < 1 || chapter > book.chapters) continue;
    cursor += 1;

    // Optional separator / "versiculo" / "verso" / ":"
    let startVerse: number | null = null;
    let endVerse: number | null = null;
    while (cursor < tokens.length && /^(versiculo|versiculos|verso|versos|v|vs|e|:|ponto|virgula)$/.test(tokens[cursor])) {
      if (/^(versiculo|versiculos|verso|versos|v|vs|:)$/.test(tokens[cursor])) {
        sawVerseWord = true;
      }
      cursor += 1;
    }

    if (cursor < tokens.length && /^\d{1,3}$/.test(tokens[cursor])) {
      const sv = Number(tokens[cursor]);
      if (sv >= 1 && sv <= 200) {
        startVerse = sv;
        cursor += 1;
        if (
          cursor + 1 < tokens.length &&
          /^(a|ate|-|ao)$/.test(tokens[cursor]) &&
          /^\d{1,3}$/.test(tokens[cursor + 1])
        ) {
          const ev = Number(tokens[cursor + 1]);
          if (ev >= sv && ev <= Math.min(200, sv + 12)) {
            endVerse = ev;
          }
        }
      }
    }

    // Avoid false positives for bare short alias + single number without verse or "capítulo"
    const isShortAlias = bookLen === 1 && tokens[i].length <= 2;
    if (isShortAlias && startVerse === null && !sawChapterWord) continue;

    return {
      bookId: book.id,
      bookName: book.name,
      bookAbbrev: book.abbrev,
      chapter,
      startVerse: startVerse ?? 1,
      endVerse: endVerse ?? startVerse ?? 1,
      hasExplicitVerse: startVerse !== null,
      confidence:
        startVerse !== null
          ? sawVerseWord || sawChapterWord
            ? 0.96
            : 0.91
          : sawChapterWord
            ? 0.84
            : 0.78,
    };
  }

  return null;
}

// ============================================================================
// 2. All-10-Translations Offline Inverted Quote Index
// ============================================================================

interface IndexedVerseSlot {
  key: string; // `${bookId}:${chapter}:${verse}`
  bookId: number;
  chapter: number;
  verse: number;
  normByTrans: Array<{ tid: EmetTranslationId; norm: string; words: string[]; bigrams: Set<string> }>;
}

const DEFAULT_TIEBREAK_ORDER: EmetTranslationId[] = [
  'NVI', 'ARA', 'ARC', 'ACF', 'NVT', 'NAA', 'KJA', 'NTLH', 'KJF', 'AA',
];

export interface BibleQuoteMatch {
  bookId: number;
  chapter: number;
  verse: number;
  sourceTranslation: EmetTranslationId;
  text: string;
  confidence: number;
}

export class OfflineBibleQuoteIndex {
  private slots: IndexedVerseSlot[] = [];
  private keyToSlotId = new Map<string, number>();
  private postings = new Map<string, number[]>();
  private indexedTranslations = new Set<EmetTranslationId>();
  private building = false;
  private buildPromise: Promise<void> | null = null;

  get indexedCount(): number {
    return this.indexedTranslations.size;
  }

  get totalTranslations(): number {
    return EMET_TRANSLATIONS.length;
  }

  get isReady(): boolean {
    return this.indexedTranslations.size === EMET_TRANSLATIONS.length;
  }

  async ensureAllIndexed(
    preferredFirst?: EmetTranslationId,
    onProgress?: (indexed: number, total: number, status: 'indexing' | 'ready' | 'error') => void
  ): Promise<void> {
    if (this.isReady) {
      onProgress?.(this.indexedCount, this.totalTranslations, 'ready');
      return;
    }
    if (this.building && this.buildPromise) {
      return this.buildPromise;
    }
    this.building = true;

    const order: EmetTranslationId[] = [];
    if (preferredFirst && EMET_TRANSLATIONS.some((t) => t.id === preferredFirst)) {
      order.push(preferredFirst);
    }
    for (const t of EMET_TRANSLATIONS) {
      if (!order.includes(t.id)) order.push(t.id);
    }

    this.buildPromise = (async () => {
      try {
        onProgress?.(this.indexedCount, this.totalTranslations, 'indexing');
        for (const tid of order) {
          if (this.indexedTranslations.has(tid)) continue;
          await ensureBibleLoaded(tid);
          const flat = getLoadedBibleFlat(tid);
          if (flat && flat.length > 0) {
            this.ingestTranslation(tid, flat);
          }
          this.indexedTranslations.add(tid);
          onProgress?.(
            this.indexedCount,
            this.totalTranslations,
            this.isReady ? 'ready' : 'indexing'
          );
          // Yield to UI and audio capture between translations
          await new Promise((resolve) => window.setTimeout(resolve, 16));
        }
        onProgress?.(this.indexedCount, this.totalTranslations, 'ready');
      } catch {
        onProgress?.(this.indexedCount, this.totalTranslations, 'error');
      } finally {
        this.building = false;
      }
    })();

    return this.buildPromise;
  }

  private ingestTranslation(
    tid: EmetTranslationId,
    rows: Array<{ bookId: number; chapter: number; verse: number; text: string }>
  ): void {
    const seenInSlotToken = new Set<string>();
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const key = `${row.bookId}:${row.chapter}:${row.verse}`;
      let slotId = this.keyToSlotId.get(key);
      let slot: IndexedVerseSlot;
      if (slotId === undefined) {
        slotId = this.slots.length;
        slot = {
          key,
          bookId: row.bookId,
          chapter: row.chapter,
          verse: row.verse,
          normByTrans: [],
        };
        this.slots.push(slot);
        this.keyToSlotId.set(key, slotId);
      } else {
        slot = this.slots[slotId];
      }

      const norm = normalizeVerseText(row.text);
      if (!norm) continue;
      // Skip exact duplicate normalized wording already stored in this slot to save RAM
      const alreadySame = slot.normByTrans.some((e) => e.norm === norm);
      if (!alreadySame) {
        const words = norm.split(' ').filter(Boolean);
        const contentTokens = tokenizeContent(norm);
        const bigrams = extractBigrams(contentTokens);
        slot.normByTrans.push({ tid, norm, words, bigrams });

        seenInSlotToken.clear();
        for (let t = 0; t < contentTokens.length; t++) {
          const tok = contentTokens[t];
          if (seenInSlotToken.has(tok)) continue;
          seenInSlotToken.add(tok);
          let arr = this.postings.get(tok);
          if (!arr) {
            arr = [slotId];
            this.postings.set(tok, arr);
          } else if (arr[arr.length - 1] !== slotId) {
            arr.push(slotId);
          }
        }
      }
    }
  }

  matchQuote(
    rawTranscript: string,
    options: {
      activeTranslation?: EmetTranslationId;
      strictSongMode?: boolean;
    } = {}
  ): BibleQuoteMatch | null {
    if (this.slots.length === 0) return null;
    if (isLikelyHallucination(rawTranscript)) return null;

    const normQuery = normalizeVerseText(rawTranscript);
    const queryWords = normQuery.split(' ').filter(Boolean);
    const minTotalWords = options.strictSongMode ? 5 : 4;
    if (queryWords.length < minTotalWords) return null;

    const contentTokens = Array.from(new Set(tokenizeContent(normQuery)));
    const minContentTokens = options.strictSongMode ? 4 : 3;
    if (contentTokens.length < minContentTokens) return null;

    const totalVerses = Math.max(1, this.slots.length);
    const queryBigrams = extractBigrams(tokenizeContent(normQuery));

    // Pick up to 8 rarest tokens present in the index
    const scoredTokens = contentTokens
      .map((tok) => {
        const list = this.postings.get(tok);
        const df = list ? list.length : 0;
        return { tok, list, df, idf: df > 0 ? Math.log((totalVerses + 1) / (df + 1)) : 0 };
      })
      .filter((x) => x.list && x.df > 0 && x.df <= HIGH_FREQ_MAX_DF)
      .sort((a, b) => a.df - b.df)
      .slice(0, 8);

    if (scoredTokens.length < 2) return null;

    // Stage 1: Accumulate IDF hit scores across candidate verses
    const candidateScores = new Map<number, { score: number; hits: number }>();
    for (let i = 0; i < scoredTokens.length; i++) {
      const { list, idf } = scoredTokens[i];
      if (!list) continue;
      for (let j = 0; j < list.length; j++) {
        const slotId = list[j];
        const prev = candidateScores.get(slotId);
        if (prev) {
          prev.score += idf;
          prev.hits += 1;
        } else {
          candidateScores.set(slotId, { score: idf, hits: 1 });
        }
      }
    }

    const minHits = options.strictSongMode ? 3 : 2;
    const topCandidates = Array.from(candidateScores.entries())
      .filter(([, v]) => v.hits >= minHits)
      .sort((a, b) => b[1].score - a[1].score)
      .slice(0, 28);

    if (topCandidates.length === 0) return null;

    // Stage 2: Verify exact token recall + bigram order + contiguous run against ALL indexed translations
    let best: BibleQuoteMatch | null = null;
    const minConfidence = options.strictSongMode ? 0.72 : 0.56;

    for (let c = 0; c < topCandidates.length; c++) {
      const [slotId] = topCandidates[c];
      const slot = this.slots[slotId];
      if (!slot) continue;

      let bestSlotScore = 0;
      let bestTid: EmetTranslationId | null = null;

      for (let v = 0; v < slot.normByTrans.length; v++) {
        const variant = slot.normByTrans[v];
        const verseWordSet = new Set(variant.words);
        let matched = 0;
        let idfMatched = 0;
        let idfTotal = 0;
        for (let t = 0; t < contentTokens.length; t++) {
          const tok = contentTokens[t];
          const df = this.postings.get(tok)?.length ?? totalVerses * 0.5;
          const idf = Math.log((totalVerses + 1) / (df + 1));
          idfTotal += idf;
          if (verseWordSet.has(tok) || variant.norm.includes(tok)) {
            matched += 1;
            idfMatched += idf;
          }
        }

        if (matched < minContentTokens) continue;
        const tokenRecall = idfTotal > 0 ? idfMatched / idfTotal : 0;

        let bigramHits = 0;
        if (queryBigrams.size > 0) {
          for (const bg of queryBigrams) {
            if (variant.bigrams.has(bg)) bigramHits += 1;
          }
        }
        const bigramScore = queryBigrams.size > 0 ? bigramHits / queryBigrams.size : 0;
        const runLen = maxContiguousWordRun(queryWords, variant.words);

        if (options.strictSongMode && bigramHits < 1 && runLen < 3) continue;
        if (!options.strictSongMode && runLen < 2 && bigramHits < 1 && matched < 4) continue;

        const runBonus = runLen >= 5 ? 0.24 : runLen >= 4 ? 0.18 : runLen >= 3 ? 0.12 : runLen >= 2 ? 0.05 : 0;
        const score = Math.min(0.99, tokenRecall * 0.62 + bigramScore * 0.24 + runBonus);

        const isTie = Math.abs(score - bestSlotScore) < 0.015;
        const preferCandidate =
          score > bestSlotScore + 0.015 ||
          (isTie &&
            bestTid !== null &&
            ((variant.tid === options.activeTranslation && bestTid !== options.activeTranslation) ||
              (bestTid !== options.activeTranslation &&
                DEFAULT_TIEBREAK_ORDER.indexOf(variant.tid) <
                  DEFAULT_TIEBREAK_ORDER.indexOf(bestTid))));

        if (preferCandidate) {
          bestSlotScore = score;
          bestTid = variant.tid;
        }
      }

      if (bestTid && bestSlotScore >= minConfidence && (!best || bestSlotScore > best.confidence)) {
        const text =
          getLoadedEmetRangeText(bestTid, slot.bookId, slot.chapter, slot.verse, slot.verse) ?? '';
        if (!text) continue;
        best = {
          bookId: slot.bookId,
          chapter: slot.chapter,
          verse: slot.verse,
          sourceTranslation: bestTid,
          text,
          confidence: Number(bestSlotScore.toFixed(3)),
        };
      }
    }

    return best;
  }
}

export const sharedBibleQuoteIndex = new OfflineBibleQuoteIndex();

export async function resolveSuggestedVerseFromTranscript(
  transcript: string,
  options: {
    activeEmetTranslation: EmetTranslationId;
    strictSongMode?: boolean;
  }
): Promise<SuggestedVerse | null> {
  const snippet = transcript.trim();
  if (!snippet || isLikelyHallucination(snippet)) return null;

  // 1) Direct spoken reference takes immediate priority (works before quote index finishes!)
  const parsedRef = parseSpokenBibleReference(snippet);
  if (parsedRef) {
    const tid = options.activeEmetTranslation;
    let verseText = getLoadedEmetRangeText(
      tid,
      parsedRef.bookId,
      parsedRef.chapter,
      parsedRef.startVerse,
      parsedRef.endVerse
    );
    if (!verseText) {
      try {
        await ensureBibleLoaded(tid);
        verseText = getLoadedEmetRangeText(
          tid,
          parsedRef.bookId,
          parsedRef.chapter,
          parsedRef.startVerse,
          parsedRef.endVerse
        );
      } catch {
        verseText = null;
      }
    }
    // Verify verse exists if translation is loaded (reject hallucinated verse numbers like "João 3:99")
    if (verseText) {
      const book = getBibleBookById(parsedRef.bookId);
      const referenceLabel = formatBibleReferenceLabel({
        book,
        chapter: parsedRef.chapter,
        startVerse: parsedRef.startVerse,
        endVerse: parsedRef.endVerse > parsedRef.startVerse ? parsedRef.endVerse : undefined,
      });
      return {
        id: `${parsedRef.bookId}:${parsedRef.chapter}:${parsedRef.startVerse}-${parsedRef.endVerse}:${tid}`,
        bookId: parsedRef.bookId,
        bookName: book.name,
        bookAbbrev: book.abbrev,
        chapter: parsedRef.chapter,
        startVerse: parsedRef.startVerse,
        endVerse: parsedRef.endVerse,
        referenceLabel,
        sourceTranslation: tid,
        projectionTranslation: mapEmetToLuminaTranslation(tid),
        text: verseText,
        confidence: parsedRef.confidence,
        matchedBy: 'reference',
        heardSnippet: snippet,
        detectedAt: Date.now(),
      };
    }
  }

  // 2) Quoted biblical passage across all 10 offline translations
  const quoteMatch = sharedBibleQuoteIndex.matchQuote(snippet, {
    activeTranslation: options.activeEmetTranslation,
    strictSongMode: options.strictSongMode,
  });
  if (!quoteMatch) return null;

  const book = getBibleBookById(quoteMatch.bookId);
  const referenceLabel = formatBibleReferenceLabel({
    book,
    chapter: quoteMatch.chapter,
    startVerse: quoteMatch.verse,
  });
  return {
    id: `${quoteMatch.bookId}:${quoteMatch.chapter}:${quoteMatch.verse}-${quoteMatch.verse}:${quoteMatch.sourceTranslation}`,
    bookId: quoteMatch.bookId,
    bookName: book.name,
    bookAbbrev: book.abbrev,
    chapter: quoteMatch.chapter,
    startVerse: quoteMatch.verse,
    endVerse: quoteMatch.verse,
    referenceLabel,
    sourceTranslation: quoteMatch.sourceTranslation,
    projectionTranslation: mapEmetToLuminaTranslation(quoteMatch.sourceTranslation),
    text: quoteMatch.text,
    confidence: quoteMatch.confidence,
    matchedBy: 'quote',
    heardSnippet: snippet,
    detectedAt: Date.now(),
  };
}
