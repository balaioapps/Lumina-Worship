import * as pdfjsLib from 'pdfjs-dist';
import { BIBLE_BOOKS } from '../data/bibleBooks';
import type {
  BibleBook,
  BibleTranslation,
  EmetBibleRef,
  EmetOutline,
  EmetOutlineBlock,
} from '../types/worship';

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version || '3.11.174'}/pdf.worker.min.js`;



export interface EmetParseProgress {
  current: number;
  total: number;
  label: string;
}

export class EmetPdfParseError extends Error {
  code: 'NO_TEXT_LAYER' | 'EMPTY_PDF' | 'READ_ERROR';
  constructor(message: string, code: 'NO_TEXT_LAYER' | 'EMPTY_PDF' | 'READ_ERROR') {
    super(message);
    this.name = 'EmetPdfParseError';
    this.code = code;
  }
}

interface RawPdfLine {
  pageNum: number;
  y: number;
  text: string;
  fontSize: number;
  isBold: boolean;
}

function stripAccents(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface BookAliasEntry {
  alias: string;
  book: BibleBook;
  requireAccentJob?: boolean;
}

// Build sorted alias catalog once (longest aliases first so "1 Coríntios" beats "Cor" and "1 João" beats "João")
const BOOK_ALIAS_CATALOG: BookAliasEntry[] = (() => {
  const entries: BookAliasEntry[] = [];
  const add = (alias: string, book: BibleBook, requireAccentJob = false) => {
    const clean = alias.trim();
    if (!clean) return;
    entries.push({ alias: clean, book, requireAccentJob });
  };

  for (const book of BIBLE_BOOKS) {
    if (book.id === 18) {
      // Special handling for Jó so "Jo 3:16" stays João and "Jó 42:2" / "Job 42:2" matches Jó
      add('Jó', book, true);
      add('Job', book, false);
      continue;
    }

    add(book.name, book);
    add(stripAccents(book.name), book);
    add(book.abbrev, book);
    add(stripAccents(book.abbrev), book);

    for (const al of book.aliases) {
      if (al === 'jo_at') continue;
      add(al, book);
    }

    // Add Roman numeral prefixes for numbered books (I, II, III)
    const numMatch = book.name.match(/^([1-3])\s+(.+)$/);
    if (numMatch) {
      const roman = numMatch[1] === '1' ? 'I' : numMatch[1] === '2' ? 'II' : 'III';
      const rest = numMatch[2];
      add(`${roman} ${rest}`, book);
      add(`${roman} ${stripAccents(rest)}`, book);
      add(`${numMatch[1]}ª ${rest}`, book);
      add(`${numMatch[1]}º ${rest}`, book);
    }
  }

  // Extra common Portuguese church variations
  const extras: [string, number][] = [
    ['Salmo', 19],
    ['Cântico dos Cânticos', 22],
    ['Cantico dos Canticos', 22],
    ['Cantares de Salomão', 22],
    ['Atos dos Apóstolos', 44],
    ['Atos dos Apostolos', 44],
    ['Filemon', 57],
    ['Oseias', 28],
    ['Miqueias', 33],
    ['Lamentacoes de Jeremias', 25],
    ['1 Tess', 52],
    ['2 Tess', 53],
    ['1 Tim', 54],
    ['2 Tim', 55],
    ['1 Cor', 46],
    ['2 Cor', 47],
    ['1 Ped', 60],
    ['2 Ped', 61],
    ['1 Sam', 9],
    ['2 Sam', 10],
    ['1 Crôn', 13],
    ['2 Crôn', 14],
    ['1 Cron', 13],
    ['2 Cron', 14],
    ['Deut', 5],
    ['Gên', 1],
    ['Gen', 1],
    ['Êxo', 2],
    ['Exo', 2],
    ['Prov', 20],
    ['Ecl', 21],
    ['Isa', 23],
    ['Jer', 24],
    ['Eze', 26],
    ['Dan', 27],
    ['Mat', 40],
    ['Mar', 41],
    ['Luc', 42],
    ['Rom', 45],
    ['Gál', 48],
    ['Gal', 48],
    ['Efés', 49],
    ['Efes', 49],
    ['Filip', 50],
    ['Col', 51],
    ['Heb', 58],
    ['Tia', 59],
    ['Apoc', 66],
  ];

  for (const [alias, id] of extras) {
    const found = BIBLE_BOOKS.find((b) => b.id === id);
    if (found) add(alias, found);
  }

  // Deduplicate by lowercased alias (preserving special accented Jó)
  const seen = new Set<string>();
  const unique: BookAliasEntry[] = [];
  for (const entry of entries) {
    const key = entry.requireAccentJob ? 'jó_exact' : stripAccents(entry.alias);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(entry);
  }

  return unique.sort((a, b) => b.alias.length - a.alias.length);
})();

const BOOK_ALIAS_MAP = new Map<string, BibleBook>();
for (const entry of BOOK_ALIAS_CATALOG) {
  if (!entry.requireAccentJob) {
    BOOK_ALIAS_MAP.set(stripAccents(entry.alias), entry.book);
  }
}

const BOOK_PATTERN_SOURCE = BOOK_ALIAS_CATALOG.map((e) =>
  escapeRegex(e.alias).replace(/\s+/g, '\\s+')
).join('|');

// Matches: "João 3:16", "Jo 3:16-18", "1 Coríntios 13:4–7", "Rm 8.28", "Sl 23:1,2", "Jó 42:2"
const SCRIPTURE_REGEX = new RegExp(
  `(?<![\\p{L}\\d])(${BOOK_PATTERN_SOURCE})\\.?\\s+(\\d{1,3})\\s*[:.,]\\s*(\\d{1,3})(?:\\s*(?:[-–—]|\\ba\\b)\\s*(\\d{1,3}))?(?![\\p{L}\\d])`,
  'giu'
);

// Matches explicit chapter-only base scripture like "Texto-base: Salmos 23" or "Leitura: Isaías 53"
const CHAPTER_ONLY_REGEX = new RegExp(
  `(?<![\\p{L}\\d])(${BOOK_PATTERN_SOURCE})\\.?\\s+(\\d{1,3})(?![\\p{L}\\d:.,])`,
  'giu'
);

function resolveBookToken(rawBook: string): BibleBook | null {
  const trimmed = rawBook.trim();
  if (/^j[óÓ]$/.test(trimmed)) {
    return BIBLE_BOOKS.find((b) => b.id === 18) ?? null;
  }
  const normalized = stripAccents(trimmed).replace(/\s+/g, ' ');
  return BOOK_ALIAS_MAP.get(normalized) ?? null;
}

export function formatBibleRefLabel(
  bookName: string,
  chapter: number,
  startVerse: number,
  endVerse: number
): string {
  const versePart = startVerse === endVerse ? `${startVerse}` : `${startVerse}-${endVerse}`;
  return `${bookName} ${chapter}:${versePart}`;
}

/**
 * Extracts all valid Brazilian Portuguese Bible references from arbitrary text in order of appearance.
 */
export function extractBibleReferencesFromText(
  text: string,
  allowChapterOnly = false
): EmetBibleRef[] {
  const found: EmetBibleRef[] = [];
  const seenKeys = new Set<string>();

  SCRIPTURE_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = SCRIPTURE_REGEX.exec(text)) !== null) {
    const book = resolveBookToken(match[1]);
    if (!book) continue;
    const chapter = Number(match[2]);
    const startVerse = Number(match[3]);
    const rawEnd = match[4] ? Number(match[4]) : startVerse;
    const endVerse = rawEnd >= startVerse && rawEnd - startVerse <= 40 ? rawEnd : startVerse;

    if (chapter < 1 || chapter > book.chapters) continue;
    if (startVerse < 1 || startVerse > 176) continue;

    const key = `${book.id}:${chapter}:${startVerse}-${endVerse}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    found.push({
      id: `ref-${book.id}-${chapter}-${startVerse}-${endVerse}`,
      bookId: book.id,
      bookName: book.name,
      abbrev: book.abbrev,
      chapter,
      startVerse,
      endVerse,
      label: formatBibleRefLabel(book.name, chapter, startVerse, endVerse),
    });
  }

  if (allowChapterOnly && found.length === 0) {
    CHAPTER_ONLY_REGEX.lastIndex = 0;
    const chMatch = CHAPTER_ONLY_REGEX.exec(text);
    if (chMatch) {
      const book = resolveBookToken(chMatch[1]);
      const chapter = Number(chMatch[2]);
      if (book && chapter >= 1 && chapter <= book.chapters) {
        found.push({
          id: `ref-${book.id}-${chapter}-1-1`,
          bookId: book.id,
          bookName: book.name,
          abbrev: book.abbrev,
          chapter,
          startVerse: 1,
          endVerse: 1,
          label: `${book.name} ${chapter}:1`,
        });
      }
    }
  }

  return found;
}

function isBoilerplateLine(text: string): boolean {
  const clean = text.trim();
  if (!clean) return true;
  if (/^p[aá]gina\s+\d+(\s*(de|\/)\s*\d+)?$/i.test(clean)) return true;
  if (/^\d+\s*\/\s*\d+$/.test(clean)) return true;
  if (/^\d{1,3}$/.test(clean)) return true;
  if (/^https?:\/\//i.test(clean)) return true;
  if (/^(emet|emet\s+b[ií]blia|emet\s+esbo[cç]o|gerado\s+(por|no)\s+emet)$/i.test(clean)) {
    return true;
  }
  return false;
}

function isLikelyHeading(line: RawPdfLine, bodyFontSize: number): boolean {
  const text = line.text.trim();
  if (text.length < 3 || text.length > 135) return false;

  // Classic sermon section titles
  if (
    /^(introdu[cç][aã]o|contexto|desenvolvimento|aplica[cç][aã]o(\s+pr[aá]tica)?|conclus[aã]o|apelo|ora[cç][aã]o(\s+final)?|desafio|reflex[aã]o|resumo|considera[cç][õo]es\s+finais|texto[-\s]?base|leitura\s+b[ií]blica|objetivo|tema\s+central)\b/i.test(
      text
    )
  ) {
    return true;
  }

  // Numbered, Roman, or explicit point prefixes
  if (
    /^((ponto|t[óo]pico|passo|princ[ií]pio|verdade|li[cç][aã]o|parte)\s+\d+|[1-9]\d?\s*[.)-]\s+\S|[IVX]{1,4}\s*[.)-]\s+\S)/i.test(
      text
    ) &&
    text.length <= 120
  ) {
    return true;
  }

  // Visual hierarchy: larger font than body prose
  if (line.fontSize >= bodyFontSize * 1.15 && text.length <= 125) {
    return true;
  }

  // Bold short standalone line not ending in comma/semicolon
  if (line.isBold && text.length <= 95 && !/[,;]$/.test(text)) {
    return true;
  }

  // ALL-CAPS short section header
  if (
    text.length >= 4 &&
    text.length <= 70 &&
    text === text.toUpperCase() &&
    /[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{3,}/.test(text)
  ) {
    return true;
  }

  return false;
}

function isLikelyQuote(text: string): boolean {
  const clean = text.trim();
  if (/^(cita[cç][aã]o|frase(\s+de\s+impacto|\s+chave)?|destaque|verdade\s+central|ideia\s+central)\s*:/i.test(clean)) {
    return true;
  }
  if (/^[“"«].+[”"»](\s*[-—].+)?$/.test(clean) && clean.length >= 18 && clean.length <= 260) {
    return true;
  }
  return false;
}

function cleanQuoteText(text: string): string {
  return text
    .replace(/^(cita[cç][aã]o|frase(\s+de\s+impacto|\s+chave)?|destaque|verdade\s+central|ideia\s+central)\s*:\s*/i, '')
    .replace(/^[“"«]\s*/, '')
    .replace(/\s*[”"»]$/, '')
    .trim();
}

function splitProjectorBodyAndNotes(paragraphs: string[]): { body: string; stageNotes?: string } {
  const joined = paragraphs
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n');

  if (!joined) return { body: '' };

  if (joined.length <= 185 && paragraphs.length <= 2) {
    return { body: joined.replace(/\n+/g, ' ') };
  }

  // Pick the first clean sentence or concise line for the sanctuary screen, keeping full text in stageNotes
  const firstPara = paragraphs[0]?.replace(/\s+/g, ' ').trim() ?? '';
  const sentenceMatch = firstPara.match(/^(.{25,180}?[.!?])(?:\s|$)/);
  let concise = sentenceMatch ? sentenceMatch[1].trim() : firstPara;
  if (concise.length > 185) {
    const cut = concise.slice(0, 180);
    const lastSpace = cut.lastIndexOf(' ');
    concise = `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trim()}…`;
  }

  return {
    body: concise,
    stageNotes: joined,
  };
}

function computeMedianFontSize(lines: RawPdfLine[]): number {
  const sizes = lines
    .map((l) => l.fontSize)
    .filter((s) => Number.isFinite(s) && s > 4)
    .sort((a, b) => a - b);
  if (sizes.length === 0) return 12;
  return sizes[Math.floor(sizes.length / 2)];
}

/**
 * Extracts text lines with font metrics from a local PDF file client-side (100% offline).
 */
async function extractStructuredLinesFromPdf(
  file: File,
  onProgress?: (progress: EmetParseProgress) => void
): Promise<RawPdfLine[]> {
  let arrayBuffer: ArrayBuffer;
  try {
    arrayBuffer = await file.arrayBuffer();
  } catch {
    throw new EmetPdfParseError('Não foi possível ler o arquivo PDF selecionado.', 'READ_ERROR');
  }

  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const totalPages = pdf.numPages;
  if (totalPages === 0) {
    await loadingTask.destroy();
    throw new EmetPdfParseError('O arquivo PDF não possui páginas.', 'EMPTY_PDF');
  }

  const allLines: RawPdfLine[] = [];

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    onProgress?.({
      current: pageNum,
      total: totalPages,
      label: `Lendo esboço do Emet (página ${pageNum} de ${totalPages})...`,
    });

    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const styles = (textContent.styles ?? {}) as Record<string, { fontFamily?: string }>;

    interface TextChunk {
      x: number;
      y: number;
      width: number;
      fontSize: number;
      isBold: boolean;
      str: string;
    }

    const chunks: TextChunk[] = [];
    for (const rawItem of textContent.items) {
      if (!('str' in rawItem) || typeof rawItem.str !== 'string') continue;
      const str = rawItem.str;
      if (!str.trim()) continue;
      const tr = rawItem.transform as number[];
      const fontSize = Math.max(Math.abs(tr[0] ?? 0), Math.abs(tr[3] ?? 0), rawItem.height ?? 11);
      const x = tr[4] ?? 0;
      const y = tr[5] ?? 0;
      const width = rawItem.width ?? 0;
      const fontName = String(rawItem.fontName ?? '');
      const fontFamily = String(styles[fontName]?.fontFamily ?? '');
      const isBold = /bold|black|semibold|demi|heavy/i.test(`${fontName} ${fontFamily}`);
      chunks.push({ x, y, width, fontSize, isBold, str });
    }

    // Group chunks into visual lines by Y coordinate (PDF Y goes bottom-to-top)
    chunks.sort((a, b) => b.y - a.y || a.x - b.x);
    const lineGroups: { y: number; fontSize: number; items: TextChunk[] }[] = [];

    for (const chunk of chunks) {
      const tolerance = Math.max(3, chunk.fontSize * 0.45);
      const matchGroup = lineGroups.find((g) => Math.abs(g.y - chunk.y) <= tolerance);
      if (matchGroup) {
        matchGroup.items.push(chunk);
        matchGroup.fontSize = Math.max(matchGroup.fontSize, chunk.fontSize);
      } else {
        lineGroups.push({ y: chunk.y, fontSize: chunk.fontSize, items: [chunk] });
      }
    }

    lineGroups.sort((a, b) => b.y - a.y);

    for (const group of lineGroups) {
      group.items.sort((a, b) => a.x - b.x);
      let lineText = '';
      let prevRight = -Infinity;
      let boldChars = 0;
      let totalChars = 0;

      for (const item of group.items) {
        const piece = item.str;
        const gap = item.x - prevRight;
        if (
          lineText.length > 0 &&
          !lineText.endsWith(' ') &&
          !piece.startsWith(' ') &&
          gap > item.fontSize * 0.14
        ) {
          lineText += ' ';
        }
        lineText += piece;
        prevRight = item.x + item.width;
        const len = piece.trim().length;
        totalChars += len;
        if (item.isBold) boldChars += len;
      }

      const cleaned = lineText.replace(/\s+/g, ' ').trim();
      if (!isBoilerplateLine(cleaned)) {
        allLines.push({
          pageNum,
          y: group.y,
          text: cleaned,
          fontSize: group.fontSize,
          isBold: totalChars > 0 && boldChars / totalChars >= 0.6,
        });
      }
    }

    page.cleanup();
  }

  await loadingTask.destroy();

  const totalChars = allLines.reduce((acc, l) => acc + l.text.length, 0);
  if (totalChars < 20) {
    throw new EmetPdfParseError(
      'Este PDF parece ser composto apenas por imagens escaneadas (sem texto selecionável). Você pode importá-lo como slides visuais na aba Mídia & PIX.',
      'NO_TEXT_LAYER'
    );
  }

  return allLines;
}

/**
 * Parses an Emet Bible & Sermon Outline PDF into a structured EmetOutline ready for review & projection.
 */
export async function parseEmetOutlinePdf(
  file: File,
  defaultTranslation: BibleTranslation = 'NVI',
  onProgress?: (progress: EmetParseProgress) => void
): Promise<EmetOutline> {
  const lines = await extractStructuredLinesFromPdf(file, onProgress);
  const bodyFontSize = computeMedianFontSize(lines);

  const fallbackTitle = file.name
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let title = '';
  let preacher = '';
  let dateLabel = '';
  let baseScripture = '';

  const consumedLineIndexes = new Set<number>();

  // Scan top of page 1 for metadata & main sermon title
  const topLimit = Math.min(lines.length, 14);
  let maxTopFont = 0;
  for (let i = 0; i < topLimit; i++) {
    if (lines[i].pageNum === 1 && lines[i].fontSize > maxTopFont) {
      maxTopFont = lines[i].fontSize;
    }
  }

  for (let i = 0; i < topLimit; i++) {
    const line = lines[i];
    if (line.pageNum !== 1) break;
    const text = line.text;

    const titleLabel = text.match(/^(t[ií]tulo|tema|serm[aã]o|mensagem|estudo)\s*:\s*(.+)$/i);
    if (titleLabel && !title) {
      title = titleLabel[2].trim();
      consumedLineIndexes.add(i);
      continue;
    }

    const preacherLabel = text.match(/^(pregador|pastor|ministro|ministrante|autor|por)\s*:\s*(.+)$/i);
    if (preacherLabel && !preacher) {
      preacher = preacherLabel[2].trim();
      consumedLineIndexes.add(i);
      continue;
    }

    const dateMatch = text.match(/^data\s*:\s*(.+)$/i);
    if (dateMatch && !dateLabel) {
      dateLabel = dateMatch[1].trim();
      consumedLineIndexes.add(i);
      continue;
    }

    const baseMatch = text.match(
      /^(texto[-\s]?base|leitura(\s+b[ií]blica)?|passagem|refer[êe]ncia(\s+base)?|base\s+b[ií]blica)\s*:\s*(.+)$/i
    );
    if (baseMatch && !baseScripture) {
      baseScripture = baseMatch[4].trim();
      consumedLineIndexes.add(i);
      continue;
    }

    // Detect largest font line near top as sermon title
    if (
      !title &&
      i <= 5 &&
      line.fontSize >= Math.max(bodyFontSize * 1.25, maxTopFont * 0.92) &&
      text.length >= 3 &&
      text.length <= 130 &&
      !/^\d{2}\/\d{2}\/\d{2,4}$/.test(text)
    ) {
      title = text;
      consumedLineIndexes.add(i);
      continue;
    }

    // Bare Brazilian date near top
    if (!dateLabel && i <= 6 && /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(text)) {
      dateLabel = text;
      consumedLineIndexes.add(i);
    }
  }

  if (!title) {
    // Fallback to first non-consumed short line on page 1 or filename
    const firstCandidateIdx = lines.findIndex(
      (l, idx) => !consumedLineIndexes.has(idx) && l.pageNum === 1 && l.text.length <= 110
    );
    if (firstCandidateIdx >= 0 && firstCandidateIdx <= 3) {
      title = lines[firstCandidateIdx].text;
      consumedLineIndexes.add(firstCandidateIdx);
    } else {
      title = fallbackTitle || 'Esboço do Emet';
    }
  }

  // Collect all unique Bible references in document order
  const allRefs: EmetBibleRef[] = [];
  const globalRefSeen = new Set<string>();
  const registerRef = (ref: EmetBibleRef) => {
    if (!globalRefSeen.has(ref.id)) {
      globalRefSeen.add(ref.id);
      allRefs.push(ref);
    }
  };

  const baseRefs = baseScripture ? extractBibleReferencesFromText(baseScripture, true) : [];
  for (const r of baseRefs) registerRef(r);

  const outlineId = `emet-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const blocks: EmetOutlineBlock[] = [];
  let blockCounter = 0;
  const nextBlockId = () => `${outlineId}-b${++blockCounter}`;

  // Block 01: Cover Slide
  const coverSubParts = [
    baseScripture || baseRefs[0]?.label || '',
    preacher,
    dateLabel,
  ].filter(Boolean);

  blocks.push({
    id: nextBlockId(),
    kind: 'cover',
    label: 'Capa da Mensagem',
    headline: title,
    body: coverSubParts.join(' · '),
    stageNotes: coverSubParts.length > 0 ? coverSubParts.join(' — ') : undefined,
  });

  // If base scripture detected at top, insert its scripture block right after the Cover
  const emittedScriptureIdsInFlow = new Set<string>();
  for (const ref of baseRefs) {
    blocks.push({
      id: nextBlockId(),
      kind: 'scripture',
      label: 'Texto-Base',
      headline: ref.label,
      body: `Projetar ${ref.label} (${defaultTranslation})`,
      bibleRef: ref,
    });
    emittedScriptureIdsInFlow.add(ref.id);
  }

  // Group remaining lines into structured sections (headings + paragraphs + quotes + inline scriptures)
  interface DraftSection {
    heading: string;
    paragraphs: string[];
    refs: EmetBibleRef[];
  }

  const sections: DraftSection[] = [];
  let currentSection: DraftSection | null = null;
  let lastLineY = 0;
  let lastPageNum = 0;

  const pushCurrentSection = () => {
    if (!currentSection) return;
    if (currentSection.heading || currentSection.paragraphs.length > 0) {
      sections.push(currentSection);
    }
    currentSection = null;
  };

  for (let i = 0; i < lines.length; i++) {
    if (consumedLineIndexes.has(i)) continue;
    const line = lines[i];
    const text = line.text;
    const lineRefs = extractBibleReferencesFromText(text, false);
    for (const r of lineRefs) registerRef(r);

    // Standalone quote block
    if (isLikelyQuote(text)) {
      pushCurrentSection();
      sections.push({
        heading: '__QUOTE__',
        paragraphs: [cleanQuoteText(text)],
        refs: lineRefs,
      });
      lastLineY = line.y;
      lastPageNum = line.pageNum;
      continue;
    }

    // Standalone heading / sermon point
    if (isLikelyHeading(line, bodyFontSize)) {
      pushCurrentSection();
      currentSection = {
        heading: text,
        paragraphs: [],
        refs: [...lineRefs],
      };
      lastLineY = line.y;
      lastPageNum = line.pageNum;
      continue;
    }

    // Regular body / bullet line
    if (!currentSection) {
      currentSection = {
        heading: '',
        paragraphs: [],
        refs: [],
      };
    }

    for (const r of lineRefs) {
      if (!currentSection.refs.some((existing) => existing.id === r.id)) {
        currentSection.refs.push(r);
      }
    }

    const startsNewBullet = /^([•●◦▪▫–—*-]|\d+[.)]|[a-z][.)])\s+/.test(text);
    const verticalGap =
      lastPageNum === line.pageNum ? Math.abs(lastLineY - line.y) : line.fontSize * 3;
    const isNewParagraph =
      currentSection.paragraphs.length === 0 ||
      startsNewBullet ||
      verticalGap > Math.max(line.fontSize * 1.65, 18);

    if (isNewParagraph) {
      currentSection.paragraphs.push(text.replace(/^[•●◦▪▫–—*-]\s+/, '').trim());
    } else {
      const lastIdx = currentSection.paragraphs.length - 1;
      currentSection.paragraphs[lastIdx] = `${currentSection.paragraphs[lastIdx]} ${text}`.trim();
    }

    lastLineY = line.y;
    lastPageNum = line.pageNum;
  }

  pushCurrentSection();

  // Convert draft sections into clean projection blocks
  let pointNumber = 0;

  for (const sec of sections) {
    if (sec.heading === '__QUOTE__') {
      const quoteText = sec.paragraphs[0] ?? '';
      if (quoteText) {
        blocks.push({
          id: nextBlockId(),
          kind: 'quote',
          label: 'Frase de Destaque',
          headline: quoteText,
          body: preacher ? `— ${preacher}` : title,
        });
      }
    } else if (sec.heading) {
      // Check if the heading itself is purely a Bible reference line like "João 3:16"
      const headingRefs = extractBibleReferencesFromText(sec.heading, false);
      const isPureRefHeading =
        headingRefs.length === 1 &&
        sec.heading.replace(/[()[\]—–\-:.,\s]/g, '').length <=
          headingRefs[0].label.replace(/[:.,\s-]/g, '').length + 4;

      if (isPureRefHeading && sec.paragraphs.length === 0) {
        const ref = headingRefs[0];
        blocks.push({
          id: nextBlockId(),
          kind: 'scripture',
          label: 'Leitura Bíblica',
          headline: ref.label,
          body: `Projetar ${ref.label} (${defaultTranslation})`,
          bibleRef: ref,
        });
        emittedScriptureIdsInFlow.add(ref.id);
        continue;
      }

      pointNumber += 1;
      const { body, stageNotes } = splitProjectorBodyAndNotes(sec.paragraphs);
      const cleanHeading = sec.heading.replace(/^\d+\s*[.)-]\s+/, '').trim();
      const labelMatch = sec.heading.match(
        /^(introdu[cç][aã]o|conclus[aã]o|aplica[cç][aã]o(\s+pr[aá]tica)?|apelo|ora[cç][aã]o|contexto|desafio)\b/i
      );
      const blockLabel = labelMatch
        ? labelMatch[0]
        : `Ponto ${String(pointNumber).padStart(2, '0')}`;

      blocks.push({
        id: nextBlockId(),
        kind: 'point',
        label: blockLabel,
        headline: cleanHeading || sec.heading,
        body,
        stageNotes,
      });
    } else if (sec.paragraphs.length > 0) {
      // Unheaded prose (e.g. intro or unstructured notes) -> create clean concise blocks
      for (const para of sec.paragraphs) {
        if (para.length < 4) continue;
        pointNumber += 1;
        const { body, stageNotes } = splitProjectorBodyAndNotes([para]);
        // If short paragraph, make it the headline directly
        if (para.length <= 125) {
          blocks.push({
            id: nextBlockId(),
            kind: 'point',
            label: `Ponto ${String(pointNumber).padStart(2, '0')}`,
            headline: para,
            body: '',
          });
        } else {
          blocks.push({
            id: nextBlockId(),
            kind: 'point',
            label: `Ponto ${String(pointNumber).padStart(2, '0')}`,
            headline: body,
            body: '',
            stageNotes: stageNotes ?? para,
          });
        }
      }
    }

    // Interleave Bible scripture blocks cited within this section right after the point
    for (const ref of sec.refs) {
      if (emittedScriptureIdsInFlow.has(ref.id)) continue;
      emittedScriptureIdsInFlow.add(ref.id);
      blocks.push({
        id: nextBlockId(),
        kind: 'scripture',
        label: 'Versículo Citado',
        headline: ref.label,
        body: `Projetar ${ref.label} (${defaultTranslation})`,
        bibleRef: ref,
      });
    }
  }

  // Fill baseScripture from first detected reference if none explicitly labeled
  if (!baseScripture && allRefs[0]) {
    baseScripture = allRefs[0].label;
    if (blocks[0] && blocks[0].kind === 'cover' && !blocks[0].body) {
      blocks[0].body = [baseScripture, preacher, dateLabel].filter(Boolean).join(' · ');
    }
  }

  const now = Date.now();
  return {
    id: outlineId,
    title,
    preacher: preacher || undefined,
    dateLabel: dateLabel || undefined,
    baseScripture: baseScripture || undefined,
    translation: defaultTranslation,
    fileName: file.name,
    blocks,
    references: allRefs,
    createdAt: now,
    updatedAt: now,
  };
}
