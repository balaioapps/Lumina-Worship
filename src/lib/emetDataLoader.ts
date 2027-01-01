import { BIBLE_BOOKS } from '../data/bibleBooks';
import type { BibleTranslation } from '../types/worship';
import { findBiblicalCitationsForVerse } from './emetBiblicalCitations';
import {
  isVerseInsidePericope,
  parsePericopeRange,
  type ResolvedPericopeRange,
} from './emetPericopeResolver';

/** Saved upstream Emet repository for syncing study bases and features */
export const EMET_UPSTREAM_REPO_URL = 'https://github.com/balaioapps/Emet';
export const EMET_UPSTREAM_SYNCED_COMMIT = '4c255578';

export type EmetTranslationId =
  | 'KJF'
  | 'NVI'
  | 'NVT'
  | 'ARA'
  | 'ARC'
  | 'ACF'
  | 'KJA'
  | 'NAA'
  | 'NTLH'
  | 'AA';

export interface EmetTranslationSpec {
  id: EmetTranslationId;
  shortLabel: string;
  name: string;
  path: string;
}

export const EMET_TRANSLATIONS: EmetTranslationSpec[] = [
  { id: 'KJF', shortLabel: 'KJF', name: 'King James Fiel 1611 (KJF)', path: '/emet-data/kjf_bible_ptbr.tsv.gz' },
  { id: 'NVI', shortLabel: 'NVI', name: 'Nova Versão Internacional (NVI)', path: '/emet-data/bibles/nvi_bible_ptbr.tsv.gz' },
  { id: 'NVT', shortLabel: 'NVT', name: 'Nova Versão Transformadora (NVT)', path: '/emet-data/bibles/nvt_bible_ptbr.tsv.gz' },
  { id: 'ARA', shortLabel: 'ARA', name: 'Almeida Revista e Atualizada (ARA)', path: '/emet-data/bibles/ara_bible_ptbr.tsv.gz' },
  { id: 'ARC', shortLabel: 'ARC', name: 'Almeida Revista e Corrigida (ARC)', path: '/emet-data/bibles/arc_bible_ptbr.tsv.gz' },
  { id: 'ACF', shortLabel: 'ACF', name: 'Almeida Corrigida Fiel (ACF)', path: '/emet-data/bibles/acf_bible_ptbr.tsv.gz' },
  { id: 'KJA', shortLabel: 'KJA', name: 'King James Atualizada (KJA)', path: '/emet-data/bibles/kja_bible_ptbr.tsv.gz' },
  { id: 'NAA', shortLabel: 'NAA', name: 'Nova Almeida Atualizada (NAA)', path: '/emet-data/bibles/naa_bible_ptbr.tsv.gz' },
  { id: 'NTLH', shortLabel: 'NTLH', name: 'Nova Tradução na Linguagem de Hoje (NTLH)', path: '/emet-data/bibles/ntlh_bible_ptbr.tsv.gz' },
  { id: 'AA', shortLabel: 'AA', name: 'Almeida Revisada Imprensa Bíblica (AA)', path: '/emet-data/bibles/aa_bible_ptbr.tsv.gz' },
];

export interface EmetVerseRow {
  bookId: number;
  chapter: number;
  verse: number;
  text: string;
}

export interface EmetInterlinearWord {
  bookId: number;
  chapter: number;
  verse: number;
  wordOrder: number;
  originalText: string;
  transliteration: string;
  strongCode: string;
  morphCode: string;
  lemma: string;
  glossPt: string;
}

export interface EmetStrongEntry {
  code: string;
  language: 'HEBREW' | 'GREEK';
  lemma: string;
  transliteration: string;
  shortDef: string;
  detailedDef: string;
  etymology: string;
  usageSummary: string;
  semanticDomain: string;
}

export interface EmetCommentaryEntry {
  bookId: number;
  chapter: number;
  verse: number;
  source: string;
  type: string;
  title: string;
  content: string;
  category?: 'aquifer' | 'patristic';
  rangeLabel?: string;
  isPericopeContext?: boolean;
}

export interface EmetCrossRef {
  fromBook: number;
  fromChapter: number;
  fromVerse: number;
  toBook: number;
  toChapter: number;
  toVerse: number;
  theme: string;
  previewText: string;
}

export interface EmetSearchResult {
  bookId: number;
  bookName: string;
  abbrev: string;
  chapter: number;
  verse: number;
  text: string;
  testament: 'AT' | 'NT';
}

export interface EmetReaderPrefs {
  translation: EmetTranslationId;
  compareMode: boolean;
  secondaryTranslation: EmetTranslationId;
  mode: 'reading' | 'study' | 'interlinear';
  fontSize: number;
  fontStyle: 'serif' | 'sans';
  grammarColors: boolean;
  keyTermsOnly: boolean;
  showMorph: boolean;
  interlinearCompact: boolean;
  showInterlinearTransliteration: boolean;
  devotionalFontSize: number;
  devotionalFontStyle: 'serif' | 'sans';
  lastBookId: number;
  lastChapter: number;
  lastVerse: number;
  recentPassages: Array<{ bookId: number; chapter: number; verse?: number }>;
  lastPdfStyle: 'SERMON' | 'DAILY_MESSAGE';
  lastReferenceTab: 'interlinear' | 'study' | 'refs' | 'compare' | 'mine';
  recentSearchQueries: string[];
  pinnedOutlineIds: string[];
}

const PREFS_KEY = 'emet_pc_prefs_v1';
const DB_NAME = 'emet-pc-study-v1';
const STORE_NAME = 'raw_assets';

export const DEFAULT_EMET_PREFS: EmetReaderPrefs = {
  translation: 'NVI',
  compareMode: false,
  secondaryTranslation: 'KJF',
  mode: 'study',
  fontSize: 18,
  fontStyle: 'serif',
  grammarColors: true,
  keyTermsOnly: false,
  showMorph: false,
  interlinearCompact: false,
  showInterlinearTransliteration: true,
  devotionalFontSize: 19,
  devotionalFontStyle: 'serif',
  lastBookId: 43, // João
  lastChapter: 1,
  lastVerse: 1,
  recentPassages: [
    { bookId: 43, chapter: 1, verse: 1 },
    { bookId: 19, chapter: 23, verse: 1 },
    { bookId: 1, chapter: 1, verse: 1 },
  ],
  lastPdfStyle: 'SERMON',
  lastReferenceTab: 'interlinear',
  recentSearchQueries: [],
  pinnedOutlineIds: [],
};

export function loadEmetPrefs(): EmetReaderPrefs {
  if (typeof window === 'undefined') return DEFAULT_EMET_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_EMET_PREFS;
    const p = JSON.parse(raw) as Partial<EmetReaderPrefs>;
    const validIds = new Set(EMET_TRANSLATIONS.map((t) => t.id));
    const validRefTabs = new Set(['interlinear', 'study', 'refs', 'compare', 'mine']);
    return {
      translation: p.translation && validIds.has(p.translation) ? p.translation : DEFAULT_EMET_PREFS.translation,
      compareMode: Boolean(p.compareMode),
      secondaryTranslation:
        p.secondaryTranslation && validIds.has(p.secondaryTranslation)
          ? p.secondaryTranslation
          : DEFAULT_EMET_PREFS.secondaryTranslation,
      mode: p.mode === 'reading' || p.mode === 'interlinear' ? p.mode : 'study',
      fontSize: typeof p.fontSize === 'number' ? Math.max(14, Math.min(28, p.fontSize)) : 18,
      fontStyle: p.fontStyle === 'sans' ? 'sans' : 'serif',
      grammarColors: typeof p.grammarColors === 'boolean' ? p.grammarColors : true,
      keyTermsOnly: Boolean(p.keyTermsOnly),
      showMorph: Boolean(p.showMorph),
      interlinearCompact: Boolean(p.interlinearCompact),
      showInterlinearTransliteration:
        typeof p.showInterlinearTransliteration === 'boolean'
          ? p.showInterlinearTransliteration
          : true,
      devotionalFontSize:
        typeof p.devotionalFontSize === 'number'
          ? Math.max(15, Math.min(26, p.devotionalFontSize))
          : 19,
      devotionalFontStyle: p.devotionalFontStyle === 'sans' ? 'sans' : 'serif',
      lastBookId:
        typeof p.lastBookId === 'number' && p.lastBookId >= 1 && p.lastBookId <= 66
          ? p.lastBookId
          : 43,
      lastChapter: typeof p.lastChapter === 'number' && p.lastChapter >= 1 ? p.lastChapter : 1,
      lastVerse: typeof p.lastVerse === 'number' && p.lastVerse >= 1 ? p.lastVerse : 1,
      recentPassages: Array.isArray(p.recentPassages)
        ? p.recentPassages.slice(0, 12)
        : DEFAULT_EMET_PREFS.recentPassages,
      lastPdfStyle: p.lastPdfStyle === 'DAILY_MESSAGE' ? 'DAILY_MESSAGE' : 'SERMON',
      lastReferenceTab:
        p.lastReferenceTab && validRefTabs.has(p.lastReferenceTab)
          ? p.lastReferenceTab
          : 'interlinear',
      recentSearchQueries: Array.isArray(p.recentSearchQueries)
        ? Array.from(
            new Set(
              p.recentSearchQueries
                .filter((q): q is string => typeof q === 'string')
                .map((q) => q.trim())
                .filter((q) => q.length >= 2)
            )
          ).slice(0, 10)
        : [],
      pinnedOutlineIds: Array.isArray(p.pinnedOutlineIds)
        ? Array.from(
            new Set(p.pinnedOutlineIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0))
          )
        : [],
    };
  } catch {
    return DEFAULT_EMET_PREFS;
  }
}

export const EMET_PC_PREFS_SYNC_EVENT = 'emet-pc-prefs-sync';

export function saveEmetPrefs(
  prefs: EmetReaderPrefs,
  options?: { notifyExternal?: boolean }
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    if (options?.notifyExternal) {
      window.dispatchEvent(new CustomEvent(EMET_PC_PREFS_SYNC_EVENT));
    }
  } catch {
    // ignore quota errors
  }
}

export function mapEmetToLuminaTranslation(id: EmetTranslationId): BibleTranslation {
  if (id === 'KJF') return 'KJA';
  if (id === 'AA') return 'ARA';
  return id;
}

// ============================================================================
// Dedicated IndexedDB cache (separate from Lumina's live projection storage)
// ============================================================================

let dbPromise: Promise<IDBDatabase> | null = null;

function openEmetDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

/**
 * Safely clears only the temporary decompressed Bible/Strong/commentary read cache.
 * Never touches user sermons, series, schedule, notes, highlights, or bookmarks.
 */
export async function clearEmetReadCache(): Promise<void> {
  try {
    const db = await openEmetDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // ignore if IndexedDB is unavailable
  }
}

async function readCachedText(key: string): Promise<string | null> {
  try {
    const db = await openEmetDb();
    return await new Promise<string | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writeCachedText(key: string, value: string): Promise<void> {
  try {
    const db = await openEmetDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  } catch {
    // ignore storage errors — in-memory cache still works
  }
}

async function fetchAndDecompressText(url: string, cacheKey: string): Promise<string> {
  const cached = await readCachedText(cacheKey);
  if (cached) return cached;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Falha ao carregar base de estudo (${res.status}): ${url}`);
  }
  const buffer = await res.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  let text: string;
  // Detect gzip magic bytes (0x1f 0x8b) so we never double-decompress
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream !== 'undefined') {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      text = await new Response(stream).text();
    } else {
      throw new Error('Seu navegador não suporta descompressão gzip nativa (DecompressionStream).');
    }
  } else {
    text = new TextDecoder('utf-8').decode(bytes);
  }

  // Persist asynchronously without blocking UI
  void writeCachedText(cacheKey, text);
  return text;
}

export function normalizeStrongCode(raw: string): string {
  const trimmed = (raw || '').trim().toUpperCase().replace(/\s+/g, '');
  const m = trimmed.match(/^([HG])0*(\d+)([A-Z]?)$/);
  if (!m) return trimmed;
  return `${m[1]}${m[2].padStart(4, '0')}${m[3]}`;
}

export function normalizeSearchText(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

// ============================================================================
// In-memory lazy caches
// ============================================================================

const bibleCache = new Map<EmetTranslationId, Map<string, EmetVerseRow[]>>();
const bibleFlatCache = new Map<EmetTranslationId, EmetVerseRow[]>();
const bibleInflight = new Map<EmetTranslationId, Promise<void>>();

let originalsCache: Map<string, string> | null = null;
let originalsInflight: Promise<Map<string, string>> | null = null;

const interlinearBookCache = new Map<number, Map<string, EmetInterlinearWord[]>>();
const interlinearInflight = new Map<number, Promise<Map<string, EmetInterlinearWord[]>>>();

let strongMapCache: Map<string, EmetStrongEntry> | null = null;
let strongListCache: EmetStrongEntry[] | null = null;
let strongInflight: Promise<EmetStrongEntry[]> | null = null;

interface IndexedPericopeNote {
  entry: EmetCommentaryEntry;
  range: ResolvedPericopeRange;
}

interface NotesAndCommentariesBundle {
  directMap: Map<string, EmetCommentaryEntry[]>;
  pericopesByBook: Map<number, IndexedPericopeNote[]>;
}

let notesBundleCache: NotesAndCommentariesBundle | null = null;
let notesBundleInflight: Promise<NotesAndCommentariesBundle> | null = null;

let tskCrossRefsCache: Map<string, EmetCrossRef[]> | null = null;
let tskCrossRefsInflight: Promise<Map<string, EmetCrossRef[]>> | null = null;

function parseChapterMap(tsv: string): {
  chapterMap: Map<string, EmetVerseRow[]>;
  flat: EmetVerseRow[];
} {
  const chapterMap = new Map<string, EmetVerseRow[]>();
  const flat: EmetVerseRow[] = [];
  const lines = tsv.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const t1 = line.indexOf('\t');
    if (t1 < 0) continue;
    const t2 = line.indexOf('\t', t1 + 1);
    if (t2 < 0) continue;
    const t3 = line.indexOf('\t', t2 + 1);
    if (t3 < 0) continue;
    const bookId = Number(line.slice(0, t1));
    const chapter = Number(line.slice(t1 + 1, t2));
    const verse = Number(line.slice(t2 + 1, t3));
    const text = line.slice(t3 + 1).trim();
    if (!bookId || !chapter || !verse || !text) continue;
    const row: EmetVerseRow = { bookId, chapter, verse, text };
    flat.push(row);
    const key = `${bookId}:${chapter}`;
    let list = chapterMap.get(key);
    if (!list) {
      list = [];
      chapterMap.set(key, list);
    }
    list.push(row);
  }
  return { chapterMap, flat };
}

export async function ensureBibleLoaded(id: EmetTranslationId): Promise<void> {
  if (bibleCache.has(id)) return;
  const inflight = bibleInflight.get(id);
  if (inflight) return inflight;
  const spec = EMET_TRANSLATIONS.find((t) => t.id === id);
  if (!spec) throw new Error(`Tradução desconhecida: ${id}`);
  const p = (async () => {
    const tsv = await fetchAndDecompressText(spec.path, `bible_v3_${id}`);
    const parsed = parseChapterMap(tsv);
    bibleCache.set(id, parsed.chapterMap);
    bibleFlatCache.set(id, parsed.flat);
  })().finally(() => {
    bibleInflight.delete(id);
  });
  bibleInflight.set(id, p);
  return p;
}

export async function loadEmetChapter(
  id: EmetTranslationId,
  bookId: number,
  chapter: number
): Promise<EmetVerseRow[]> {
  await ensureBibleLoaded(id);
  return bibleCache.get(id)?.get(`${bookId}:${chapter}`) ?? [];
}

export function getLoadedBibleFlat(id: EmetTranslationId): EmetVerseRow[] | null {
  return bibleFlatCache.get(id) ?? null;
}

export function getLoadedEmetVerseText(
  id: EmetTranslationId,
  bookId: number,
  chapter: number,
  verse: number
): string | null {
  const list = bibleCache.get(id)?.get(`${bookId}:${chapter}`);
  if (!list) return null;
  const row = list.find((r) => r.verse === verse);
  return row ? row.text : null;
}

export function getLoadedEmetRangeText(
  id: EmetTranslationId,
  bookId: number,
  chapter: number,
  startVerse: number,
  endVerse: number
): string | null {
  const list = bibleCache.get(id)?.get(`${bookId}:${chapter}`);
  if (!list) return null;
  const rows = list.filter((r) => r.verse >= startVerse && r.verse <= endVerse);
  if (rows.length === 0) return null;
  if (rows.length === 1) return rows[0].text;
  return rows.map((r) => `${r.verse}. ${r.text}`).join(' ');
}

export async function searchEmetBible(
  id: EmetTranslationId,
  query: string,
  testament: 'ALL' | 'AT' | 'NT' = 'ALL',
  limit = 120
): Promise<EmetSearchResult[]> {
  const norm = normalizeSearchText(query);
  if (norm.length < 2) return [];
  await ensureBibleLoaded(id);
  const flat = bibleFlatCache.get(id) ?? [];
  const tokens = norm.split(/\s+/).filter(Boolean);
  const results: EmetSearchResult[] = [];
  for (let i = 0; i < flat.length; i++) {
    const row = flat[i];
    const isAt = row.bookId <= 39;
    if (testament === 'AT' && !isAt) continue;
    if (testament === 'NT' && isAt) continue;
    const haystack = normalizeSearchText(row.text);
    let ok = true;
    for (let t = 0; t < tokens.length; t++) {
      if (!haystack.includes(tokens[t])) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const book = BIBLE_BOOKS.find((b) => b.id === row.bookId);
    results.push({
      bookId: row.bookId,
      bookName: book?.name ?? `Livro ${row.bookId}`,
      abbrev: book?.abbrev ?? '',
      chapter: row.chapter,
      verse: row.verse,
      text: row.text,
      testament: isAt ? 'AT' : 'NT',
    });
    if (results.length >= limit) break;
  }
  return results;
}

export async function loadOriginalVerseText(
  bookId: number,
  chapter: number,
  verse: number
): Promise<string | null> {
  if (!originalsCache) {
    if (!originalsInflight) {
      originalsInflight = fetchAndDecompressText(
        '/emet-data/originals_verses_ptbr.tsv.gz',
        'originals_v2'
      ).then((tsv) => {
        const map = new Map<string, string>();
        const lines = tsv.split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (!line) continue;
          const cols = line.split('\t');
          if (cols.length >= 4) {
            map.set(`${cols[0]}:${cols[1]}:${cols[2]}`, cols[3].trim());
          }
        }
        originalsCache = map;
        return map;
      });
    }
    originalsCache = await originalsInflight;
  }
  return originalsCache.get(`${bookId}:${chapter}:${verse}`) ?? null;
}

export async function loadInterlinearChapter(
  bookId: number,
  chapter: number
): Promise<Map<number, EmetInterlinearWord[]>> {
  let bookMap = interlinearBookCache.get(bookId);
  if (!bookMap) {
    let inflight = interlinearInflight.get(bookId);
    if (!inflight) {
      inflight = fetchAndDecompressText(
        `/emet-data/interlinear_books/book_${bookId}.tsv.gz`,
        `interlinear_book_v5_${bookId}`
      )
        .then((tsv) => {
          const map = new Map<string, EmetInterlinearWord[]>();
          const lines = tsv.split(/\r?\n/);
          for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (!line) continue;
            const cols = line.split('\t');
            if (cols.length < 10) continue;
            const bId = Number(cols[0]);
            const ch = Number(cols[1]);
            const v = Number(cols[2]);
            const wordOrder = Number(cols[3]) || 1;
            const originalText = cols[4].trim();
            if (!bId || !ch || !v || !originalText) continue;
            const entry: EmetInterlinearWord = {
              bookId: bId,
              chapter: ch,
              verse: v,
              wordOrder,
              originalText,
              transliteration: cols[5].trim() || originalText,
              strongCode: normalizeStrongCode(cols[6]),
              morphCode: cols[7].trim(),
              lemma: cols[8].trim() || originalText,
              glossPt: cols[9].trim(),
            };
            const key = `${ch}:${v}`;
            let list = map.get(key);
            if (!list) {
              list = [];
              map.set(key, list);
            }
            list.push(entry);
          }
          interlinearBookCache.set(bookId, map);
          return map;
        })
        .finally(() => {
          interlinearInflight.delete(bookId);
        });
      interlinearInflight.set(bookId, inflight);
    }
    bookMap = await inflight;
  }

  const out = new Map<number, EmetInterlinearWord[]>();
  const prefix = `${chapter}:`;
  for (const [k, words] of bookMap.entries()) {
    if (k.startsWith(prefix)) {
      const v = Number(k.slice(prefix.length));
      out.set(v, words);
    }
  }
  return out;
}

export async function ensureStrongLexiconLoaded(): Promise<EmetStrongEntry[]> {
  if (strongListCache) return strongListCache;
  if (!strongInflight) {
    strongInflight = fetchAndDecompressText(
      '/emet-data/strong_lexicon_ptbr.tsv.gz',
      'strong_lexicon_v5'
    ).then((tsv) => {
      const map = new Map<string, EmetStrongEntry>();
      const list: EmetStrongEntry[] = [];
      const lines = tsv.split(/\r?\n/);
      const richness = (e: EmetStrongEntry) =>
        Math.min(250, e.detailedDef.length) +
        Math.min(100, e.shortDef.length) +
        (e.semanticDomain ? 80 : 0) +
        (e.usageSummary ? 40 : 0);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        const cols = line.split('\t');
        if (cols.length < 6) continue;
        const code = normalizeStrongCode(cols[0]);
        if (!code) continue;
        const langRaw = (cols[1] || '').trim().toUpperCase();
        const entry: EmetStrongEntry = {
          code,
          language: langRaw.startsWith('H') ? 'HEBREW' : 'GREEK',
          lemma: (cols[2] || '').trim() || code,
          transliteration: (cols[3] || '').trim() || code,
          shortDef: (cols[4] || '').trim(),
          detailedDef: (cols[5] || '').replace(/\\n/g, '\n').trim(),
          etymology: (cols[6] || '').trim(),
          usageSummary: (cols[7] || '').trim(),
          semanticDomain: (cols[8] || '').trim(),
        };
        if (!entry.shortDef && !entry.detailedDef) continue;
        const existing = map.get(code);
        if (!existing || richness(entry) > richness(existing)) {
          map.set(code, entry);
        }
        list.push(entry);
      }
      strongMapCache = map;
      strongListCache = list;
      return list;
    });
  }
  return strongInflight;
}

export async function lookupStrongEntry(code: string): Promise<EmetStrongEntry | null> {
  await ensureStrongLexiconLoaded();
  return strongMapCache?.get(normalizeStrongCode(code)) ?? null;
}

export async function searchStrongEntries(
  query: string,
  lang: 'ALL' | 'HEBREW' | 'GREEK' = 'ALL',
  limit = 100
): Promise<EmetStrongEntry[]> {
  const list = await ensureStrongLexiconLoaded();
  const q = normalizeSearchText(query);
  const qCode = normalizeStrongCode(query);
  const out: EmetStrongEntry[] = [];
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (lang !== 'ALL' && e.language !== lang) continue;
    if (!q) {
      out.push(e);
      if (out.length >= limit) break;
      continue;
    }
    if (
      e.code === qCode ||
      e.code.toLowerCase().includes(q) ||
      normalizeSearchText(e.transliteration).includes(q) ||
      e.lemma.toLowerCase().includes(q) ||
      normalizeSearchText(e.shortDef).includes(q) ||
      normalizeSearchText(e.detailedDef).includes(q)
    ) {
      out.push(e);
      if (out.length >= limit) break;
    }
  }
  return out;
}

function appendTsvCommentaries(
  tsv: string,
  category: 'aquifer' | 'patristic',
  directMap: Map<string, EmetCommentaryEntry[]>,
  pericopesByBook: Map<number, IndexedPericopeNote[]>
): void {
  const lines = tsv.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const cols = line.split('\t');
    if (cols.length < 7) continue;
    const b = Number(cols[0]);
    const c = Number(cols[1]);
    const v = Number(cols[2]);
    const content = cols[6].replace(/\\n/g, '\n').trim();
    if (!b || !c || !v || !content) continue;
    const source = cols[3].trim();
    const type = cols[4].trim();
    const title = cols[5].trim();
    const parsedRange =
      category === 'aquifer' && type.toUpperCase().includes('PERICOPE')
        ? parsePericopeRange(title, c, v)
        : null;

    const entry: EmetCommentaryEntry = {
      bookId: b,
      chapter: c,
      verse: v,
      source,
      type,
      title,
      content,
      category,
      rangeLabel: parsedRange?.rangeLabel,
      isPericopeContext: Boolean(parsedRange),
    };

    if (parsedRange) {
      let bookList = pericopesByBook.get(b);
      if (!bookList) {
        bookList = [];
        pericopesByBook.set(b, bookList);
      }
      bookList.push({ entry, range: parsedRange });
    } else {
      const key = `${b}:${c}:${v}`;
      let arr = directMap.get(key);
      if (!arr) {
        arr = [];
        directMap.set(key, arr);
      }
      arr.push(entry);
    }
  }
}

export async function loadVerseNotesAndCommentaries(
  bookId: number,
  chapter: number,
  verse: number
): Promise<EmetCommentaryEntry[]> {
  if (!notesBundleCache) {
    if (!notesBundleInflight) {
      notesBundleInflight = Promise.all([
        fetchAndDecompressText('/emet-data/aquifer_study_notes_ptbr.tsv.gz', 'aquifer_notes_v3'),
        fetchAndDecompressText('/emet-data/patristic_catena_ptbr.tsv.gz', 'patristic_catena_v1').catch(
          () => ''
        ),
      ])
        .then(([aquiferTsv, patristicTsv]) => {
          const directMap = new Map<string, EmetCommentaryEntry[]>();
          const pericopesByBook = new Map<number, IndexedPericopeNote[]>();
          appendTsvCommentaries(aquiferTsv, 'aquifer', directMap, pericopesByBook);
          if (patristicTsv) {
            appendTsvCommentaries(patristicTsv, 'patristic', directMap, pericopesByBook);
          }
          const bundle: NotesAndCommentariesBundle = { directMap, pericopesByBook };
          notesBundleCache = bundle;
          return bundle;
        })
        .finally(() => {
          notesBundleInflight = null;
        });
    }
    notesBundleCache = await notesBundleInflight;
  }

  const direct = notesBundleCache.directMap.get(`${bookId}:${chapter}:${verse}`) ?? [];
  const bookPericopes = notesBundleCache.pericopesByBook.get(bookId) ?? [];
  const pericopeMatches: EmetCommentaryEntry[] = [];
  for (let i = 0; i < bookPericopes.length; i++) {
    const item = bookPericopes[i];
    if (isVerseInsidePericope(item.range, chapter, verse)) {
      pericopeMatches.push({
        ...item.entry,
        isPericopeContext: item.entry.chapter !== chapter || item.entry.verse !== verse,
      });
    }
  }

  // Order: direct Aquifer notes -> Patristic Catena -> Pericope range context notes
  const directAquifer = direct.filter((e) => e.category !== 'patristic');
  const directPatristic = direct.filter((e) => e.category === 'patristic');
  return [...directAquifer, ...directPatristic, ...pericopeMatches];
}

async function ensureTskCrossRefsLoaded(): Promise<Map<string, EmetCrossRef[]>> {
  if (tskCrossRefsCache) return tskCrossRefsCache;
  if (!tskCrossRefsInflight) {
    tskCrossRefsInflight = fetchAndDecompressText(
      '/emet-data/tsk_cross_references_ptbr.tsv.gz',
      'tsk_xrefs_v1'
    )
      .then((tsv) => {
        const map = new Map<string, EmetCrossRef[]>();
        const lines = tsv.split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (!line) continue;
          const cols = line.split('\t');
          if (cols.length < 8) continue;
          const fromBook = Number(cols[0]);
          const fromChapter = Number(cols[1]);
          const fromVerse = Number(cols[2]);
          const toBook = Number(cols[3]);
          const toChapter = Number(cols[4]);
          const toVerse = Number(cols[5]);
          if (!fromBook || !fromChapter || !fromVerse || !toBook || !toChapter || !toVerse) {
            continue;
          }
          const key = `${fromBook}:${fromChapter}:${fromVerse}`;
          let list = map.get(key);
          if (!list) {
            list = [];
            map.set(key, list);
          }
          list.push({
            fromBook,
            fromChapter,
            fromVerse,
            toBook,
            toChapter,
            toVerse,
            theme: cols[6].trim() || 'TSK',
            previewText: cols[7].trim(),
          });
        }
        tskCrossRefsCache = map;
        return map;
      })
      .catch(() => {
        const empty = new Map<string, EmetCrossRef[]>();
        tskCrossRefsCache = empty;
        return empty;
      })
      .finally(() => {
        tskCrossRefsInflight = null;
      });
  }
  return tskCrossRefsInflight;
}

export async function loadVerseCrossRefs(
  bookId: number,
  chapter: number,
  verse: number
): Promise<EmetCrossRef[]> {
  const curated = findBiblicalCitationsForVerse(bookId, chapter, verse);
  const tskMap = await ensureTskCrossRefsLoaded();
  const tskList = tskMap.get(`${bookId}:${chapter}:${verse}`) ?? [];

  const seen = new Set<string>();
  const merged: EmetCrossRef[] = [];
  for (const ref of curated) {
    const key = `${ref.toBook}:${ref.toChapter}:${ref.toVerse}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(ref);
    }
  }
  for (const ref of tskList) {
    const key = `${ref.toBook}:${ref.toChapter}:${ref.toVerse}`;
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(ref);
      if (merged.length >= 40) break;
    }
  }
  return merged;
}

export function getBookLabel(bookId: number): string {
  return BIBLE_BOOKS.find((b) => b.id === bookId)?.name ?? `Livro ${bookId}`;
}

export function getBookAbbrev(bookId: number): string {
  return BIBLE_BOOKS.find((b) => b.id === bookId)?.abbrev ?? '';
}

export function isHebrewTestament(bookId: number): boolean {
  return bookId >= 1 && bookId <= 39;
}

export type EmetDevotionalPeriod = 'M' | 'E';

export interface EmetSpurgeonDevotional {
  d: number;
  m: number;
  md: number;
  dk: string; // "MM-DD"
  dl: string; // "1 de Janeiro"
  pr?: EmetDevotionalPeriod; // 'M' = Manhã, 'E' = Vigília da Noite
  t: string; // title
  r: string; // reference string
  b: number; // bookId
  c: number; // chapter
  vs: number; // startVerse
  ve: number; // endVerse
  q: string; // verse quote
  p: string[]; // paragraphs
  tg: string[]; // tags
}

/**
 * Returns a stable read-tracking key that preserves legacy Morning keys ("MM-DD")
 * while keeping Evening keys distinct ("MM-DD_E").
 */
export function getDevotionalReadKey(dk: string, period: EmetDevotionalPeriod): string {
  return period === 'E' ? `${dk}_E` : dk;
}

export function estimateDevotionalMinutes(entry: EmetSpurgeonDevotional): number {
  const words = [entry.t, entry.q, ...entry.p]
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(2, Math.min(8, Math.round(words / 165)));
}

let spurgeonMorningCache: EmetSpurgeonDevotional[] | null = null;
let spurgeonMorningInflight: Promise<EmetSpurgeonDevotional[]> | null = null;
let spurgeonEveningCache: EmetSpurgeonDevotional[] | null = null;
let spurgeonEveningInflight: Promise<EmetSpurgeonDevotional[]> | null = null;

export async function loadSpurgeonDevotionals(
  period: EmetDevotionalPeriod = 'M'
): Promise<EmetSpurgeonDevotional[]> {
  if (period === 'E') {
    if (spurgeonEveningCache) return spurgeonEveningCache;
    if (!spurgeonEveningInflight) {
      spurgeonEveningInflight = fetchAndDecompressText(
        '/emet-data/spurgeon_evening_ptbr.json.gz',
        'spurgeon_evening_ptbr_v1'
      )
        .then((jsonText) => {
          const parsed = JSON.parse(jsonText) as EmetSpurgeonDevotional[];
          spurgeonEveningCache = Array.isArray(parsed)
            ? parsed.map((item) => ({ ...item, pr: 'E' as const }))
            : [];
          return spurgeonEveningCache;
        })
        .finally(() => {
          spurgeonEveningInflight = null;
        });
    }
    return spurgeonEveningInflight;
  }

  if (spurgeonMorningCache) return spurgeonMorningCache;
  if (!spurgeonMorningInflight) {
    spurgeonMorningInflight = fetchAndDecompressText(
      '/emet-data/spurgeon_morning_evening_ptbr.json.gz',
      'spurgeon_ptbr_v3'
    )
      .then((jsonText) => {
        const parsed = JSON.parse(jsonText) as EmetSpurgeonDevotional[];
        spurgeonMorningCache = Array.isArray(parsed)
          ? parsed.map((item) => ({ ...item, pr: 'M' as const }))
          : [];
        return spurgeonMorningCache;
      })
      .finally(() => {
        spurgeonMorningInflight = null;
      });
  }
  return spurgeonMorningInflight;
}

export function getCachedStudyStatus(): {
  biblesLoaded: number;
  strongLoaded: boolean;
  notesLoaded: boolean;
  crossRefsLoaded: boolean;
  spurgeonLoaded: boolean;
} {
  return {
    biblesLoaded: bibleCache.size,
    strongLoaded: Boolean(strongListCache),
    notesLoaded: Boolean(notesBundleCache),
    crossRefsLoaded: Boolean(tskCrossRefsCache),
    spurgeonLoaded: Boolean(spurgeonMorningCache || spurgeonEveningCache),
  };
}
