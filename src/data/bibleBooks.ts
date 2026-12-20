import type { BibleBook } from '../types/worship';

export const BIBLE_BOOKS: BibleBook[] = [
  { id: 1, name: 'Gênesis', abbrev: 'Gn', aliases: ['gn', 'gen', 'genesis'], chapters: 50, testament: 'AT' },
  { id: 2, name: 'Êxodo', abbrev: 'Êx', aliases: ['ex', 'exo', 'exodo'], chapters: 40, testament: 'AT' },
  { id: 3, name: 'Levítico', abbrev: 'Lv', aliases: ['lv', 'lev', 'levitico'], chapters: 27, testament: 'AT' },
  { id: 4, name: 'Números', abbrev: 'Nm', aliases: ['nm', 'num', 'numeros'], chapters: 36, testament: 'AT' },
  { id: 5, name: 'Deuteronômio', abbrev: 'Dt', aliases: ['dt', 'deut', 'deuteronomio'], chapters: 34, testament: 'AT' },
  { id: 6, name: 'Josué', abbrev: 'Js', aliases: ['js', 'jos', 'josue'], chapters: 24, testament: 'AT' },
  { id: 7, name: 'Juízes', abbrev: 'Jz', aliases: ['jz', 'jui', 'juizes'], chapters: 21, testament: 'AT' },
  { id: 8, name: 'Rute', abbrev: 'Rt', aliases: ['rt', 'rut', 'rute'], chapters: 4, testament: 'AT' },
  { id: 9, name: '1 Samuel', abbrev: '1Sm', aliases: ['1sm', '1 sm', '1samuel', '1 samuel'], chapters: 31, testament: 'AT' },
  { id: 10, name: '2 Samuel', abbrev: '2Sm', aliases: ['2sm', '2 sm', '2samuel', '2 samuel'], chapters: 24, testament: 'AT' },
  { id: 11, name: '1 Reis', abbrev: '1Rs', aliases: ['1rs', '1 rs', '1reis', '1 reis'], chapters: 22, testament: 'AT' },
  { id: 12, name: '2 Reis', abbrev: '2Rs', aliases: ['2rs', '2 rs', '2reis', '2 reis'], chapters: 25, testament: 'AT' },
  { id: 13, name: '1 Crônicas', abbrev: '1Cr', aliases: ['1cr', '1 cr', '1cronicas', '1 cronicas'], chapters: 29, testament: 'AT' },
  { id: 14, name: '2 Crônicas', abbrev: '2Cr', aliases: ['2cr', '2 cr', '2cronicas', '2 cronicas'], chapters: 36, testament: 'AT' },
  { id: 15, name: 'Esdras', abbrev: 'Ed', aliases: ['ed', 'esd', 'esdras'], chapters: 10, testament: 'AT' },
  { id: 16, name: 'Neemias', abbrev: 'Ne', aliases: ['ne', 'nee', 'neemias'], chapters: 13, testament: 'AT' },
  { id: 17, name: 'Ester', abbrev: 'Et', aliases: ['et', 'est', 'ester'], chapters: 10, testament: 'AT' },
  { id: 18, name: 'Jó', abbrev: 'Jó', aliases: ['jo_at', 'job'], chapters: 42, testament: 'AT' },
  { id: 19, name: 'Salmos', abbrev: 'Sl', aliases: ['sl', 'sal', 'salmo', 'salmos'], chapters: 150, testament: 'AT' },
  { id: 20, name: 'Provérbios', abbrev: 'Pv', aliases: ['pv', 'pro', 'prov', 'proverbios'], chapters: 31, testament: 'AT' },
  { id: 21, name: 'Eclesiastes', abbrev: 'Ec', aliases: ['ec', 'ecl', 'eclesiastes'], chapters: 12, testament: 'AT' },
  { id: 22, name: 'Cânticos', abbrev: 'Ct', aliases: ['ct', 'cant', 'canticos', 'cantares'], chapters: 8, testament: 'AT' },
  { id: 23, name: 'Isaías', abbrev: 'Is', aliases: ['is', 'isa', 'isaias'], chapters: 66, testament: 'AT' },
  { id: 24, name: 'Jeremias', abbrev: 'Jr', aliases: ['jr', 'jer', 'jeremias'], chapters: 52, testament: 'AT' },
  { id: 25, name: 'Lamentações', abbrev: 'Lm', aliases: ['lm', 'lam', 'lamentacoes'], chapters: 5, testament: 'AT' },
  { id: 26, name: 'Ezequiel', abbrev: 'Ez', aliases: ['ez', 'eze', 'ezequiel'], chapters: 48, testament: 'AT' },
  { id: 27, name: 'Daniel', abbrev: 'Dn', aliases: ['dn', 'dan', 'daniel'], chapters: 12, testament: 'AT' },
  { id: 28, name: 'Oséias', abbrev: 'Os', aliases: ['os', 'ose', 'oseias'], chapters: 14, testament: 'AT' },
  { id: 29, name: 'Joel', abbrev: 'Jl', aliases: ['jl', 'joe', 'joel'], chapters: 3, testament: 'AT' },
  { id: 30, name: 'Amós', abbrev: 'Am', aliases: ['am', 'amo', 'amos'], chapters: 9, testament: 'AT' },
  { id: 31, name: 'Obadias', abbrev: 'Ob', aliases: ['ob', 'oba', 'obadias'], chapters: 1, testament: 'AT' },
  { id: 32, name: 'Jonas', abbrev: 'Jn', aliases: ['jn', 'jon', 'jonas'], chapters: 4, testament: 'AT' },
  { id: 33, name: 'Miquéias', abbrev: 'Mq', aliases: ['mq', 'miq', 'miqueias'], chapters: 7, testament: 'AT' },
  { id: 34, name: 'Naum', abbrev: 'Na', aliases: ['na', 'nau', 'naum'], chapters: 3, testament: 'AT' },
  { id: 35, name: 'Habacuque', abbrev: 'Hc', aliases: ['hc', 'hab', 'habacuque'], chapters: 3, testament: 'AT' },
  { id: 36, name: 'Sofonias', abbrev: 'Sf', aliases: ['sf', 'sof', 'sofonias'], chapters: 3, testament: 'AT' },
  { id: 37, name: 'Ageu', abbrev: 'Ag', aliases: ['ag', 'age', 'ageu'], chapters: 2, testament: 'AT' },
  { id: 38, name: 'Zacarias', abbrev: 'Zc', aliases: ['zc', 'zac', 'zacarias'], chapters: 14, testament: 'AT' },
  { id: 39, name: 'Malaquias', abbrev: 'Ml', aliases: ['ml', 'mal', 'malaquias'], chapters: 4, testament: 'AT' },
  { id: 40, name: 'Mateus', abbrev: 'Mt', aliases: ['mt', 'mat', 'mateus'], chapters: 28, testament: 'NT' },
  { id: 41, name: 'Marcos', abbrev: 'Mc', aliases: ['mc', 'mar', 'marcos'], chapters: 16, testament: 'NT' },
  { id: 42, name: 'Lucas', abbrev: 'Lc', aliases: ['lc', 'luc', 'lucas'], chapters: 24, testament: 'NT' },
  { id: 43, name: 'João', abbrev: 'Jo', aliases: ['jo', 'joao'], chapters: 21, testament: 'NT' },
  { id: 44, name: 'Atos', abbrev: 'At', aliases: ['at', 'atos'], chapters: 28, testament: 'NT' },
  { id: 45, name: 'Romanos', abbrev: 'Rm', aliases: ['rm', 'rom', 'romanos'], chapters: 16, testament: 'NT' },
  { id: 46, name: '1 Coríntios', abbrev: '1Co', aliases: ['1co', '1 co', '1cor', '1corintios', '1 corintios'], chapters: 16, testament: 'NT' },
  { id: 47, name: '2 Coríntios', abbrev: '2Co', aliases: ['2co', '2 co', '2cor', '2corintios', '2 corintios'], chapters: 13, testament: 'NT' },
  { id: 48, name: 'Gálatas', abbrev: 'Gl', aliases: ['gl', 'gal', 'galatas'], chapters: 6, testament: 'NT' },
  { id: 49, name: 'Efésios', abbrev: 'Ef', aliases: ['ef', 'efe', 'efesios'], chapters: 6, testament: 'NT' },
  { id: 50, name: 'Filipenses', abbrev: 'Fp', aliases: ['fp', 'fil', 'fl', 'filipenses'], chapters: 4, testament: 'NT' },
  { id: 51, name: 'Colossenses', abbrev: 'Cl', aliases: ['cl', 'col', 'colossenses'], chapters: 4, testament: 'NT' },
  { id: 52, name: '1 Tessalonicenses', abbrev: '1Ts', aliases: ['1ts', '1 ts', '1tessalonicenses'], chapters: 5, testament: 'NT' },
  { id: 53, name: '2 Tessalonicenses', abbrev: '2Ts', aliases: ['2ts', '2 ts', '2tessalonicenses'], chapters: 3, testament: 'NT' },
  { id: 54, name: '1 Timóteo', abbrev: '1Tm', aliases: ['1tm', '1 tm', '1timoteo'], chapters: 6, testament: 'NT' },
  { id: 55, name: '2 Timóteo', abbrev: '2Tm', aliases: ['2tm', '2 tm', '2timoteo'], chapters: 4, testament: 'NT' },
  { id: 56, name: 'Tito', abbrev: 'Tt', aliases: ['tt', 'tit', 'tito'], chapters: 3, testament: 'NT' },
  { id: 57, name: 'Filemom', abbrev: 'Fm', aliases: ['fm', 'flm', 'filemom'], chapters: 1, testament: 'NT' },
  { id: 58, name: 'Hebreus', abbrev: 'Hb', aliases: ['hb', 'heb', 'hebreus'], chapters: 13, testament: 'NT' },
  { id: 59, name: 'Tiago', abbrev: 'Tg', aliases: ['tg', 'tia', 'tiago'], chapters: 5, testament: 'NT' },
  { id: 60, name: '1 Pedro', abbrev: '1Pe', aliases: ['1pe', '1 pe', '1pedro', '1 pedro'], chapters: 5, testament: 'NT' },
  { id: 61, name: '2 Pedro', abbrev: '2Pe', aliases: ['2pe', '2 pe', '2pedro', '2 pedro'], chapters: 3, testament: 'NT' },
  { id: 62, name: '1 João', abbrev: '1Jo', aliases: ['1jo', '1 jo', '1joao', '1 joao'], chapters: 5, testament: 'NT' },
  { id: 63, name: '2 João', abbrev: '2Jo', aliases: ['2jo', '2 jo', '2joao', '2 joao'], chapters: 1, testament: 'NT' },
  { id: 64, name: '3 João', abbrev: '3Jo', aliases: ['3jo', '3 jo', '3joao', '3 joao'], chapters: 1, testament: 'NT' },
  { id: 65, name: 'Judas', abbrev: 'Jd', aliases: ['jd', 'jud', 'judas'], chapters: 1, testament: 'NT' },
  { id: 66, name: 'Apocalipse', abbrev: 'Ap', aliases: ['ap', 'apo', 'apoc', 'apocalipse'], chapters: 22, testament: 'NT' },
];

export function getBibleBookById(id: number): BibleBook {
  return BIBLE_BOOKS.find((b) => b.id === id) ?? BIBLE_BOOKS[42]; // João default
}

function stripAccents(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export interface ParsedBibleReference {
  book: BibleBook;
  chapter: number;
  startVerse?: number;
  endVerse?: number;
}

export interface PendingBibleNumbers {
  chapter: number;
  startVerse: number | null;
  endVerse: number | null;
}

function findBibleBook(rawBookQuery: string): BibleBook | null {
  const rawCompact = rawBookQuery.toLowerCase().replace(/\s+/g, '').trim();
  // Explicitly disambiguate accented "jó" (Job) from unaccented "jo" (João)
  if (rawCompact === 'jó') {
    return BIBLE_BOOKS.find((b) => b.id === 18) ?? null;
  }

  const bookQuery = stripAccents(rawBookQuery).replace(/\s+/g, ' ').trim();
  const bookCompact = bookQuery.replace(/\s+/g, '');
  if (!bookQuery) return null;

  return (
    BIBLE_BOOKS.find(
      (b) =>
        b.aliases.includes(bookQuery) ||
        b.aliases.includes(bookCompact) ||
        stripAccents(b.name) === bookQuery
    ) ??
    BIBLE_BOOKS.find(
      (b) =>
        stripAccents(b.name).startsWith(bookQuery) ||
        b.aliases.some((a) => a.startsWith(bookCompact))
    ) ??
    null
  );
}

/**
 * Parses standalone chapter/verse input when user types numbers first:
 * "23", "3:16", "3 16", "3.16", "3,16", "3:16-18"
 */
export function parsePendingNumbers(input: string): PendingBibleNumbers | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const match = trimmed.match(/^(\d{1,3})(?:[:.,\s]+(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?$/);
  if (!match) return null;

  const chapter = Number(match[1]);
  if (!Number.isFinite(chapter) || chapter < 1 || chapter > 150) return null;

  const startVerse = match[2] ? Number(match[2]) : null;
  const rawEndVerse = match[3] ? Number(match[3]) : null;
  if (startVerse !== null && (!Number.isFinite(startVerse) || startVerse < 1 || startVerse > 200)) {
    return null;
  }
  const endVerse =
    rawEndVerse !== null &&
    startVerse !== null &&
    Number.isFinite(rawEndVerse) &&
    rawEndVerse >= startVerse &&
    rawEndVerse <= 200
      ? rawEndVerse
      : null;

  return { chapter, startVerse, endVerse };
}

/**
 * Parses fast Brazilian church scripture shorthand in both directions:
 * Book-first: "Jo 3 16", "Jó 42:5", "Sl 23", "Rm 8:28-30", "1Co 13 4", "Filipenses 4:13"
 * Numbers-first: "3:16 jo", "3 16 jo", "23 sl", "8:28-30 rm", "13 4 1co"
 */
export function parseBibleReference(input: string): ParsedBibleReference | null {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return null;

  // 1) Book-first: "jo 3:16-18", "1 co 13 4", "jó 42"
  const forwardMatch = trimmed.match(
    /^([1-3]?\s?[a-zà-öø-ÿ]+)\s+(\d{1,3})(?:[:.,\s]+(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?$/i
  );
  if (forwardMatch) {
    const book = findBibleBook(forwardMatch[1]);
    const chapter = Number(forwardMatch[2]);
    const startVerse = forwardMatch[3] ? Number(forwardMatch[3]) : undefined;
    const endVerse = forwardMatch[4] ? Number(forwardMatch[4]) : undefined;

    if (book && chapter >= 1 && chapter <= book.chapters) {
      return {
        book,
        chapter,
        startVerse,
        endVerse: endVerse && startVerse && endVerse >= startVerse ? endVerse : undefined,
      };
    }
  }

  // 2) Numbers-first: "3:16 jo", "3 16 jo", "23 sl", "3:16-18 jó"
  const reverseMatch = trimmed.match(
    /^(\d{1,3})(?:[:.,\s]+(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?\s+([1-3]?\s?[a-zà-öø-ÿ]+)$/i
  );
  if (reverseMatch) {
    const chapter = Number(reverseMatch[1]);
    const startVerse = reverseMatch[2] ? Number(reverseMatch[2]) : undefined;
    const endVerse = reverseMatch[3] ? Number(reverseMatch[3]) : undefined;
    const book = findBibleBook(reverseMatch[4]);

    if (book && chapter >= 1 && chapter <= book.chapters) {
      return {
        book,
        chapter,
        startVerse,
        endVerse: endVerse && startVerse && endVerse >= startVerse ? endVerse : undefined,
      };
    }
  }

  return null;
}

export function formatBibleReferenceLabel(ref: {
  book: BibleBook;
  chapter: number;
  startVerse?: number | null;
  endVerse?: number | null;
}): string {
  if (ref.startVerse && ref.endVerse && ref.endVerse > ref.startVerse) {
    return `${ref.book.name} ${ref.chapter}:${ref.startVerse}-${ref.endVerse}`;
  }
  if (ref.startVerse) {
    return `${ref.book.name} ${ref.chapter}:${ref.startVerse}`;
  }
  return `${ref.book.name} ${ref.chapter}`;
}

