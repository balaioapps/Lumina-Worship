import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'node:crypto';
import dgram from 'node:dgram';
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import selfsigned from 'selfsigned';

const require = createRequire(import.meta.url);
const { registerBackupTransferRoutes } = require('./electron/backupTransferRoutes.cjs') as {
  registerBackupTransferRoutes: (
    app: express.Express,
    deps: {
      getPort: () => number;
      getLanUrls: (port: number, protocol?: 'http' | 'https') => string[];
      operatorStreams: Set<Response>;
      sendSse: (res: Response, event: string, data: unknown) => void;
    }
  ) => void;
};
const { registerRemoteMediaRoutes } = require('./electron/remoteMediaRoutes.cjs') as {
  registerRemoteMediaRoutes: (
    app: express.Express,
    deps: {
      getRemotePin: () => string;
      operatorStreams: Set<Response>;
      sendSse: (res: Response, event: string, data: unknown) => void;
    }
  ) => void;
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const SUPPORTED_BIBLE_TRANSLATIONS = new Set([
  'NVI',
  'ARA',
  'NTLH',
  'ACF',
  'ARC',
  'NVT',
  'NAA',
  'KJA',
  'A21',
  'NBV',
  'VFL',
  'MSG',
  'TB',
  'OL',
  'CNBB',
]);

const TRANSLATION_ALIASES: Record<string, string> = {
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

function normalizeTranslationParam(raw: unknown): string {
  const key = String(raw ?? '').trim().toUpperCase();
  return TRANSLATION_ALIASES[key] || key;
}

const TRANSLATION_SLUGS: Record<string, string> = {
  ARA: 'ARA',
  NTLH: 'NTLH',
  ACF: 'ACF11',
  ARC: 'ARC09',
  NVT: 'NVT',
  NAA: 'NAA',
  KJA: 'KJA',
  A21: 'ALM21',
  NBV: 'NBV07',
  VFL: 'VFL',
  MSG: 'MENS',
  TB: 'TB10',
  OL: 'OL',
  CNBB: 'CNBB',
};

const JSON_BIBLE_URLS: Record<string, string> = {
  NVI: 'https://raw.githubusercontent.com/thiagobodruk/biblia/master/json/nvi.json',
  ACF: 'https://raw.githubusercontent.com/thiagobodruk/biblia/master/json/acf.json',
};

interface CachedEntry<T> {
  data: T;
  expiresAt: number;
}

interface JsonBibleBook {
  abbrev: string;
  name?: string;
  chapters: string[][];
}

const bibleChapterCache = new Map<string, CachedEntry<unknown>>();
const lyricsSearchCache = new Map<string, CachedEntry<unknown>>();
const chordSearchCache = new Map<string, CachedEntry<unknown>>();
const chordFetchCache = new Map<string, CachedEntry<unknown>>();
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const CHORD_CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes
const MAX_BIBLE_CACHE_ENTRIES = 400;
const MAX_SEARCH_CACHE_ENTRIES = 200;

function setBoundedCache<T>(
  cache: Map<string, CachedEntry<T>>,
  key: string,
  entry: CachedEntry<T>,
  maxSize: number
) {
  if (cache.size >= maxSize && !cache.has(key)) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, entry);
}

const jsonBiblePromises = new Map<string, Promise<JsonBibleBook[]>>();

async function getJsonBibleBooks(translation: 'NVI' | 'ACF'): Promise<JsonBibleBook[]> {
  const existing = jsonBiblePromises.get(translation);
  if (existing) return existing;

  const loader = (async () => {
    const url = JSON_BIBLE_URLS[translation];
    const resp = await fetchWithTimeout(
      url,
      { 'User-Agent': 'LuminaWorship/1.0', Accept: 'application/json' },
      15000
    );
    if (!resp.ok) {
      jsonBiblePromises.delete(translation);
      throw new Error(`Falha ao baixar base ${translation}.`);
    }
    const rawText = (await resp.text()).replace(/^\uFEFF/, '');
    const parsed = JSON.parse(rawText) as JsonBibleBook[];
    if (!Array.isArray(parsed) || parsed.length < 66) {
      jsonBiblePromises.delete(translation);
      throw new Error(`Base ${translation} inválida.`);
    }
    return parsed;
  })().catch((err) => {
    jsonBiblePromises.delete(translation);
    throw err;
  });

  jsonBiblePromises.set(translation, loader);
  return loader;
}

function stripHtml(raw: string): string {
  return raw
    .replace(/<S>\d+<\/S>/gi, '')
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : '';
    });
}

function normalizeSearch(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

async function fetchWithTimeout(url: string, headers: Record<string, string>, timeoutMs = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { headers, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), payment=(), usb=()');
    next();
  });
  app.use(express.json({ limit: '2mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // Online Lyrics Search Proxy (LRCLIB — free, open, keyless, great Brazilian worship coverage)
  app.get('/api/lyrics/search', async (req: Request, res: Response) => {
    const query = String(req.query.q ?? '').trim().slice(0, 120);
    if (query.length < 2) {
      res.status(400).json({ error: 'Digite ao menos 2 caracteres para buscar.' });
      return;
    }

    const cacheKey = query.toLowerCase();
    const cached = lyricsSearchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ results: cached.data, cached: true });
      return;
    }

    try {
      const url = `https://lrclib.net/api/search?q=${encodeURIComponent(query)}`;
      const upstream = await fetchWithTimeout(url, {
        'User-Agent': 'LuminaWorship/1.0 (https://luminaworship.app)',
        Accept: 'application/json',
      });

      if (!upstream.ok) {
        res.status(502).json({ error: 'Serviço de letras indisponível no momento.' });
        return;
      }

      const rawList = (await upstream.json()) as Array<{
        id?: number;
        trackName?: string;
        artistName?: string;
        albumName?: string;
        duration?: number;
        instrumental?: boolean;
        plainLyrics?: string;
        syncedLyrics?: string;
      }>;

      const seen = new Set<string>();
      const cleaned = [];

      for (const item of rawList) {
        if (item.instrumental) continue;
        let lyrics = (item.plainLyrics ?? '').trim();
        if (!lyrics && item.syncedLyrics) {
          lyrics = item.syncedLyrics
            .replace(/^\[\d{2}:\d{2}(?:\.\d{1,3})?\]\s*/gm, '')
            .trim();
        }
        if (!lyrics || lyrics.length < 25) continue;

        const trackName = (item.trackName ?? 'Sem título').trim();
        const artistName = (item.artistName ?? 'Desconhecido').trim();
        const dedupKey = `${trackName.toLowerCase()}::${artistName.toLowerCase()}`;
        if (seen.has(dedupKey)) continue;
        seen.add(dedupKey);

        cleaned.push({
          id: String(item.id ?? `${dedupKey}-${cleaned.length}`),
          trackName,
          artistName,
          albumName: (item.albumName ?? '').trim(),
          duration: item.duration ?? 0,
          plainLyrics: lyrics,
        });

        if (cleaned.length >= 20) break;
      }

      setBoundedCache(
        lyricsSearchCache,
        cacheKey,
        { data: cleaned, expiresAt: Date.now() + CACHE_TTL_MS },
        MAX_SEARCH_CACHE_ENTRIES
      );

      res.json({ results: cleaned, cached: false });
    } catch {
      res.status(504).json({ error: 'Tempo esgotado ao buscar letras online. Verifique sua conexão.' });
    }
  });

  // Safe Allowlisted Online Chord Search Proxy (Cifra Club public search + chord sheet extractor)
  const ALLOWED_CHORD_HOSTS = new Set(['solr.sscdn.co', 'www.cifraclub.com.br']);
  const SAFE_CHORD_PATH_RE = /^[a-z0-9][a-z0-9-]{0,80}\/[a-z0-9][a-z0-9-]{0,120}\/?$/;

  const fetchAllowlistedChordText = async (targetUrl: string, timeoutMs = 8000): Promise<string> => {
    const parsed = new URL(targetUrl);
    if (parsed.protocol !== 'https:' || !ALLOWED_CHORD_HOSTS.has(parsed.hostname)) {
      throw new Error('Host não permitido.');
    }
    const resp = await fetchWithTimeout(
      parsed.toString(),
      {
        'User-Agent': 'Mozilla/5.0 (compatible; LuminaWorship/1.0)',
        Accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9',
      },
      timeoutMs
    );
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    return await resp.text();
  };

  app.get('/api/chords/search', async (req: Request, res: Response) => {
    const query = String(req.query.q ?? '').trim().slice(0, 120);
    if (query.length < 2) {
      res.status(400).json({ error: 'Digite ao menos 2 caracteres para buscar cifras.' });
      return;
    }

    const cacheKey = query.toLowerCase();
    const cached = chordSearchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ results: cached.data, cached: true });
      return;
    }

    try {
      const searchUrl = `https://solr.sscdn.co/cc/h2/?q=${encodeURIComponent(query)}`;
      const rawText = await fetchAllowlistedChordText(searchUrl, 8000);

      // Response may be JSON or JSONP callback(...)
      const trimmed = rawText.trim();
      const jsonStr =
        trimmed.startsWith('{') || trimmed.startsWith('[')
          ? trimmed
          : trimmed.replace(/^[a-zA-Z0-9_$.]+\(/, '').replace(/\);?\s*$/, '');

      const parsed = JSON.parse(jsonStr) as {
        response?: {
          docs?: Array<{
            t?: string;
            txt?: string;
            art?: string;
            dns?: string;
            url?: string;
            m?: string;
          }>;
        };
      };

      const docs = parsed?.response?.docs ?? [];
      const seen = new Set<string>();
      const results: Array<{ id: string; title: string; artist: string; path: string }> = [];

      for (const doc of docs) {
        // t === '2' is song in Cifra Club solr index; also accept entries with both dns (artist slug) and url (song slug)
        const artistSlug = String(doc.dns ?? '').trim().toLowerCase();
        const songSlug = String(doc.url ?? '').trim().toLowerCase().replace(/^\/+|\/+$/g, '');
        if (!artistSlug || !songSlug) continue;
        const relPath = `${artistSlug}/${songSlug}`;
        if (!SAFE_CHORD_PATH_RE.test(relPath)) continue;
        if (seen.has(relPath)) continue;
        seen.add(relPath);

        const title = String(doc.txt ?? doc.m ?? '').trim();
        const artist = String(doc.art ?? '').trim();
        if (!title || !artist) continue;

        results.push({
          id: relPath,
          title,
          artist,
          path: relPath,
        });
        if (results.length >= 16) break;
      }

      setBoundedCache(
        chordSearchCache,
        cacheKey,
        { data: results, expiresAt: Date.now() + CHORD_CACHE_TTL_MS },
        MAX_SEARCH_CACHE_ENTRIES
      );

      res.json({ results, cached: false });
    } catch {
      res.status(502).json({
        error:
          'Busca online de cifras indisponível no momento. Você pode colar a cifra diretamente no campo de texto abaixo.',
      });
    }
  });

  app.get('/api/chords/fetch', async (req: Request, res: Response) => {
    const rawPath = String(req.query.path ?? '')
      .trim()
      .toLowerCase()
      .replace(/^\/+|\/+$/g, '');

    if (!SAFE_CHORD_PATH_RE.test(rawPath)) {
      res.status(400).json({ error: 'Identificador de cifra inválido.' });
      return;
    }

    const cached = chordFetchCache.get(rawPath);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ ...(cached.data as Record<string, unknown>), cached: true });
      return;
    }

    try {
      const pageUrl = `https://www.cifraclub.com.br/${rawPath}/`;
      const html = await fetchAllowlistedChordText(pageUrl, 8500);

      // Extract musical key if available (e.g. id="cifra_tom">...<a>E</a>)
      let musicalKey = '';
      const tomMatch = html.match(/id=["']cifra_tom["'][^>]*>[\s\S]*?<a[^>]*>([^<]+)<\/a>/i);
      if (tomMatch?.[1]) {
        musicalKey = decodeHtmlEntities(tomMatch[1]).trim().slice(0, 12);
      }

      // Extract main <pre> chord block
      const preMatches = Array.from(html.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/gi));
      let bestPre = '';
      for (const match of preMatches) {
        const candidate = match[1] ?? '';
        if (candidate.length > bestPre.length) {
          bestPre = candidate;
        }
      }

      if (!bestPre || bestPre.length < 30) {
        res.status(404).json({
          error: 'Não foi possível extrair a cifra desta música. Cole a cifra manualmente no editor.',
        });
        return;
      }

      // Remove tablature blocks inside <span class="tablatura"> before stripping tags
      const withoutTabs = bestPre.replace(/<span[^>]*class=["'][^"']*tablatura[^"']*["'][^>]*>[\s\S]*?<\/span>/gi, '');
      const plainChordSheet = decodeHtmlEntities(
        withoutTabs
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<[^>]+>/g, '')
      )
        .replace(/\r\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      if (plainChordSheet.length < 20) {
        res.status(404).json({
          error: 'A cifra retornada veio vazia. Tente outro resultado ou cole manualmente.',
        });
        return;
      }

      const payload = {
        path: rawPath,
        musicalKey,
        chordSheet: plainChordSheet,
      };

      setBoundedCache(
        chordFetchCache,
        rawPath,
        { data: payload, expiresAt: Date.now() + CHORD_CACHE_TTL_MS },
        MAX_SEARCH_CACHE_ENTRIES
      );

      res.json({ ...payload, cached: false });
    } catch {
      res.status(502).json({
        error: 'Não foi possível carregar a cifra online agora. Cole a cifra manualmente no editor.',
      });
    }
  });

  // Bible Chapter Proxy across 15 Portuguese translations
  app.get('/api/bible/chapter/:translation/:bookId/:chapter', async (req: Request, res: Response) => {
    const translation = normalizeTranslationParam(req.params.translation);
    const bookId = Number(req.params.bookId);
    const chapter = Number(req.params.chapter);

    if (
      !SUPPORTED_BIBLE_TRANSLATIONS.has(translation) ||
      !Number.isInteger(bookId) ||
      bookId < 1 ||
      bookId > 66 ||
      !Number.isInteger(chapter) ||
      chapter < 1 ||
      chapter > 150
    ) {
      res.status(400).json({ error: 'Parâmetros bíblicos inválidos.' });
      return;
    }

    if (translation === 'NVI' || translation === 'ACF') {
      try {
        const books = await getJsonBibleBooks(translation);
        const book = books[bookId - 1];
        const chVerses = book?.chapters?.[chapter - 1];
        if (!chVerses) {
          res.status(404).json({ error: `Capítulo não encontrado na tradução ${translation}.` });
          return;
        }
        const verses = chVerses.map((text, idx) => ({
          verse: idx + 1,
          text: text.trim(),
        }));
        res.json({ translation, bookId, chapter, verses, cached: true });
        return;
      } catch {
        // For ACF, gracefully fall through to bolls.life ACF11 if GitHub JSON is unreachable
        if (translation === 'NVI') {
          res.status(504).json({ error: 'Não foi possível carregar a tradução NVI no momento.' });
          return;
        }
      }
    }

    const slug = TRANSLATION_SLUGS[translation];
    const cacheKey = `${translation}:${bookId}:${chapter}`;
    const cached = bibleChapterCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ translation, bookId, chapter, verses: cached.data, cached: true });
      return;
    }

    try {
      const url = `https://bolls.life/get-chapter/${slug}/${bookId}/${chapter}/`;
      const upstream = await fetchWithTimeout(url, {
        'User-Agent': 'LuminaWorship/1.0',
        Accept: 'application/json',
      });

      if (!upstream.ok) {
        res.status(502).json({ error: 'Não foi possível carregar este capítulo no servidor bíblico.' });
        return;
      }

      const rawVerses = (await upstream.json()) as Array<{
        verse?: number;
        text?: string;
      }>;

      const verses = rawVerses
        .filter((v) => typeof v.verse === 'number' && typeof v.text === 'string')
        .map((v) => ({
          verse: v.verse as number,
          text: stripHtml(v.text as string),
        }))
        .sort((a, b) => a.verse - b.verse);

      setBoundedCache(
        bibleChapterCache,
        cacheKey,
        { data: verses, expiresAt: Date.now() + CACHE_TTL_MS },
        MAX_BIBLE_CACHE_ENTRIES
      );

      res.json({ translation, bookId, chapter, verses, cached: false });
    } catch {
      res.status(504).json({ error: 'Sem resposta do servidor bíblico. Usando acervo offline quando disponível.' });
    }
  });

  // Chapter count per canonical book (1..66) for batch offline downloads
  const BOOK_CHAPTER_COUNTS = [
    50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31,
    12, 8, 66, 52, 5, 48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4,
    28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5, 5,
    3, 5, 1, 1, 1, 22,
  ];

  // Download entire 66-book Bible in one request (NVI / ACF)
  app.get('/api/bible/bundle/:translation', async (req: Request, res: Response) => {
    const translation = normalizeTranslationParam(req.params.translation);
    if (translation !== 'NVI' && translation !== 'ACF') {
      res.status(404).json({ error: 'Pacote único disponível apenas para NVI e ACF. Use /api/bible/book.' });
      return;
    }

    try {
      const rawBooks = await getJsonBibleBooks(translation);
      const books = rawBooks.slice(0, 66).map((book, bIdx) => ({
        bookId: bIdx + 1,
        chapters: (book.chapters || []).map((chVerses, cIdx) => ({
          chapter: cIdx + 1,
          verses: (chVerses || []).map((text, vIdx) => ({
            verse: vIdx + 1,
            text: String(text).trim(),
          })),
        })),
      }));
      res.json({ translation, totalBooks: books.length, books });
    } catch {
      res.status(504).json({ error: `Não foi possível baixar o pacote completo de ${translation}.` });
    }
  });

  // Download all chapters of a single book in parallel batches (for all 15 translations)
  app.get('/api/bible/book/:translation/:bookId', async (req: Request, res: Response) => {
    const translation = normalizeTranslationParam(req.params.translation);
    const bookId = Number(req.params.bookId);

    if (!SUPPORTED_BIBLE_TRANSLATIONS.has(translation) || !Number.isInteger(bookId) || bookId < 1 || bookId > 66) {
      res.status(400).json({ error: 'Parâmetros inválidos para download de livro.' });
      return;
    }

    if (translation === 'NVI' || translation === 'ACF') {
      try {
        const rawBooks = await getJsonBibleBooks(translation);
        const book = rawBooks[bookId - 1];
        const chapters: Record<number, Array<{ verse: number; text: string }>> = {};
        (book?.chapters ?? []).forEach((chVerses, cIdx) => {
          chapters[cIdx + 1] = chVerses.map((text, vIdx) => ({
            verse: vIdx + 1,
            text: String(text).trim(),
          }));
        });
        res.json({ translation, bookId, totalChapters: Object.keys(chapters).length, chapters });
        return;
      } catch {
        if (translation === 'NVI') {
          res.status(504).json({ error: 'Falha ao carregar livro da tradução NVI.' });
          return;
        }
      }
    }

    const slug = TRANSLATION_SLUGS[translation];
    const totalChapters = BOOK_CHAPTER_COUNTS[bookId - 1] ?? 1;
    const chapters: Record<number, Array<{ verse: number; text: string }>> = {};
    const CONCURRENCY = 6;

    try {
      for (let start = 1; start <= totalChapters; start += CONCURRENCY) {
        const batchNums: number[] = [];
        for (let c = start; c < start + CONCURRENCY && c <= totalChapters; c++) {
          batchNums.push(c);
        }

        await Promise.all(
          batchNums.map(async (chapter) => {
            const cacheKey = `${translation}:${bookId}:${chapter}`;
            const cached = bibleChapterCache.get(cacheKey);
            if (cached && cached.expiresAt > Date.now()) {
              chapters[chapter] = cached.data as Array<{ verse: number; text: string }>;
              return;
            }

            const url = `https://bolls.life/get-chapter/${slug}/${bookId}/${chapter}/`;
            const upstream = await fetchWithTimeout(
              url,
              { 'User-Agent': 'LuminaWorship/1.0', Accept: 'application/json' },
              12000
            );
            if (!upstream.ok) {
              throw new Error(`HTTP ${upstream.status} em ${translation} ${bookId}:${chapter}`);
            }
            const rawVerses = (await upstream.json()) as Array<{ verse?: number; text?: string }>;
            const verses = rawVerses
              .filter((v) => typeof v.verse === 'number' && typeof v.text === 'string')
              .map((v) => ({ verse: v.verse as number, text: stripHtml(v.text as string) }))
              .sort((a, b) => a.verse - b.verse);

            setBoundedCache(
              bibleChapterCache,
              cacheKey,
              { data: verses, expiresAt: Date.now() + CACHE_TTL_MS },
              MAX_BIBLE_CACHE_ENTRIES
            );
            chapters[chapter] = verses;
          })
        );
      }

      res.json({ translation, bookId, totalChapters, chapters });
    } catch {
      res.status(502).json({
        error: `Falha ao baixar ${translation} (livro ${bookId}). Tente novamente em instantes.`,
      });
    }
  });

  // Bible Keyword Search Proxy across 15 Portuguese translations
  app.get('/api/bible/search/:translation', async (req: Request, res: Response) => {
    const translation = normalizeTranslationParam(req.params.translation);
    const q = String(req.query.q ?? '').trim().slice(0, 120);

    if (!SUPPORTED_BIBLE_TRANSLATIONS.has(translation) || q.length < 3) {
      res.status(400).json({ error: 'Digite ao menos 3 caracteres para pesquisar na Bíblia.' });
      return;
    }

    if (translation === 'NVI' || translation === 'ACF') {
      try {
        const books = await getJsonBibleBooks(translation);
        const needle = normalizeSearch(q);
        const results: Array<{ bookId: number; chapter: number; verse: number; text: string }> = [];

        outer: for (let bIdx = 0; bIdx < books.length; bIdx++) {
          const chapters = books[bIdx].chapters;
          for (let cIdx = 0; cIdx < chapters.length; cIdx++) {
            const verses = chapters[cIdx];
            for (let vIdx = 0; vIdx < verses.length; vIdx++) {
              const text = verses[vIdx];
              if (normalizeSearch(text).includes(needle)) {
                results.push({
                  bookId: bIdx + 1,
                  chapter: cIdx + 1,
                  verse: vIdx + 1,
                  text: text.trim(),
                });
                if (results.length >= 60) break outer;
              }
            }
          }
        }

        res.json({ translation, results });
        return;
      } catch {
        if (translation === 'NVI') {
          res.status(504).json({ error: 'Não foi possível pesquisar na tradução NVI no momento.' });
          return;
        }
      }
    }

    const slug = TRANSLATION_SLUGS[translation];
    try {
      const url = `https://bolls.life/v2/find/${slug}?search=${encodeURIComponent(q)}&limit=60`;
      const upstream = await fetchWithTimeout(url, {
        'User-Agent': 'LuminaWorship/1.0',
        Accept: 'application/json',
      });

      if (!upstream.ok) {
        res.status(502).json({ error: 'Busca bíblica online indisponível no momento.' });
        return;
      }

      const payload = (await upstream.json()) as
        | { results?: Array<{ book?: number; chapter?: number; verse?: number; text?: string }> }
        | Array<{ book?: number; chapter?: number; verse?: number; text?: string }>;

      const list = Array.isArray(payload) ? payload : payload.results ?? [];
      const results = list
        .filter((r) => typeof r.book === 'number' && typeof r.chapter === 'number' && typeof r.verse === 'number')
        .slice(0, 30)
        .map((r) => ({
          bookId: r.book as number,
          chapter: r.chapter as number,
          verse: r.verse as number,
          text: stripHtml(String(r.text ?? '')),
        }));

      res.json({ translation, results });
    } catch {
      res.status(504).json({ error: 'Tempo esgotado na busca bíblica.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Wi-Fi Mobile Remote Control (Real-Time SSE + PIN + LAN IP Detection)
  // ---------------------------------------------------------------------------
  let remotePin = String(crypto.randomInt(1000, 10000));
  const emetOperatorSecret = crypto.randomBytes(16).toString('hex');
  const IS_CLOUD_HOSTED = Boolean(process.env.K_SERVICE);

  const safeEqualSecret = (a: string, b: string): boolean => {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  };

  const isLoopbackSocket = (req: Request): boolean => {
    const addr = String(req.socket?.remoteAddress ?? '');
    return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
  };

  // Enforce operator privilege: local loopback on LAN deployments; same-origin non-remote tab on Cloud Run
  const isOperatorCaller = (req: Request): boolean => {
    const providedOpKey = String(req.headers['x-operator-key'] ?? '').trim();
    if (providedOpKey && safeEqualSecret(providedOpKey, emetOperatorSecret)) {
      return true;
    }
    if (isLoopbackSocket(req)) {
      const referer = String(req.headers.referer ?? '');
      if (/[?&]mode=(remote|stage)\b/i.test(referer)) return false;
      return true;
    }
    if (!IS_CLOUD_HOSTED) {
      return false;
    }
    const referer = String(req.headers.referer ?? '');
    if (/[?&]mode=(remote|stage)\b/i.test(referer)) {
      return false;
    }
    const secFetchSite = String(req.headers['sec-fetch-site'] ?? '').toLowerCase();
    if (secFetchSite === 'same-origin' || secFetchSite === 'none') {
      return true;
    }
    const origin = String(req.headers.origin ?? '');
    const host = String(req.headers.host ?? '');
    if (origin && host) {
      try {
        return new URL(origin).host === host;
      } catch {
        return false;
      }
    }
    return false;
  };

  // Sliding-window PIN brute-force rate limiter (max 15 invalid attempts / 5 min per IP)
  const PIN_WINDOW_MS = 5 * 60 * 1000;
  const PIN_MAX_FAILURES = 15;
  const pinFailuresByIp = new Map<string, { count: number; resetAt: number }>();

  const getRateLimitKey = (req: Request): string => {
    const raw = IS_CLOUD_HOSTED
      ? String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? 'unknown').split(',')[0]
      : String(req.socket?.remoteAddress ?? 'unknown');
    return raw.replace(/^::ffff:/, '').trim() || 'unknown';
  };

  const verifyRemotePin = (req: Request, providedPin: string): { ok: boolean; rateLimited: boolean } => {
    const key = getRateLimitKey(req);
    const now = Date.now();
    const record = pinFailuresByIp.get(key);
    if (record && record.resetAt > now && record.count >= PIN_MAX_FAILURES) {
      return { ok: false, rateLimited: true };
    }
    if (safeEqualSecret(providedPin, remotePin)) {
      pinFailuresByIp.delete(key);
      return { ok: true, rateLimited: false };
    }
    if (!record || record.resetAt <= now) {
      if (pinFailuresByIp.size >= 500) {
        const oldest = pinFailuresByIp.keys().next().value;
        if (oldest !== undefined) pinFailuresByIp.delete(oldest);
      }
      pinFailuresByIp.set(key, { count: 1, resetAt: now + PIN_WINDOW_MS });
    } else {
      record.count += 1;
    }
    return { ok: false, rateLimited: false };
  };

  let latestRemoteSnapshot: unknown = null;
  let latestStagePayload: unknown = null;
  let boundHttpsPort: number | null = null;
  const operatorStreams = new Set<Response>();
  const remoteStreams = new Set<Response>();
  const stageStreams = new Set<Response>();

  const sendSse = (res: Response, event: string, data: unknown) => {
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    } catch {
      // client closed
    }
  };

  const broadcastPresence = () => {
    const payload = { connectedRemotes: remoteStreams.size };
    for (const op of operatorStreams) {
      sendSse(op, 'presence', payload);
    }
  };

  const broadcastStagePresence = () => {
    const payload = { connectedStageScreens: stageStreams.size };
    for (const op of operatorStreams) {
      sendSse(op, 'stage_presence', payload);
    }
  };

  const getLanIpv4Addresses = (): string[] => {
    const ips: string[] = [];
    const nets = os.networkInterfaces();
    for (const ifaceList of Object.values(nets)) {
      if (!ifaceList) continue;
      for (const addr of ifaceList) {
        if (addr.family === 'IPv4' && !addr.internal && !ips.includes(addr.address)) {
          ips.push(addr.address);
        }
      }
    }
    return ips;
  };

  const getLanUrls = (port: number, protocol: 'http' | 'https' = 'http'): string[] =>
    getLanIpv4Addresses().map((ip) => `${protocol}://${ip}:${port}`);

  app.get('/api/remote/info', (req: Request, res: Response) => {
    const operatorAllowed = isOperatorCaller(req);
    if (operatorAllowed) {
      res.json({
        pin: remotePin,
        port: PORT,
        lanUrls: getLanUrls(PORT, 'http'),
        httpsPort: boundHttpsPort,
        httpsLanUrls: boundHttpsPort ? getLanUrls(boundHttpsPort, 'https') : [],
        connectedRemotes: remoteStreams.size,
        connectedStageScreens: stageStreams.size,
      });
      return;
    }

    const suppliedPin = String(req.query.pin ?? req.headers['x-lumina-pin'] ?? '');
    if (suppliedPin) {
      const check = verifyRemotePin(req, suppliedPin);
      if (check.rateLimited) {
        res.status(429).json({ error: 'Muitas tentativas de PIN. Aguarde alguns minutos.' });
        return;
      }
      if (check.ok) {
        res.json({
          port: PORT,
          lanUrls: getLanUrls(PORT, 'http'),
          httpsPort: boundHttpsPort,
          httpsLanUrls: boundHttpsPort ? getLanUrls(boundHttpsPort, 'https') : [],
          connectedRemotes: remoteStreams.size,
          connectedStageScreens: stageStreams.size,
        });
        return;
      }
    }

    res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
  });

  app.post('/api/remote/pin/rotate', (req: Request, res: Response) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Apenas o operador pode gerar um novo PIN.' });
      return;
    }
    remotePin = String(crypto.randomInt(1000, 10000));
    for (const client of remoteStreams) {
      sendSse(client, 'auth_error', { reason: 'pin_rotated' });
      client.end();
    }
    remoteStreams.clear();
    broadcastPresence();
    res.json({ pin: remotePin });
  });

  app.get('/api/remote/events', (req: Request, res: Response) => {
    const role = String(req.query.role ?? 'remote');
    const pin = String(req.query.pin ?? '');

    if (role === 'operator' && !isOperatorCaller(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    if (role !== 'operator') {
      const check = verifyRemotePin(req, pin);
      if (!check.ok) {
        sendSse(res, 'auth_error', { reason: check.rateLimited ? 'rate_limited' : 'invalid_pin' });
        res.end();
        return;
      }
    }

    const pool = role === 'operator' ? operatorStreams : remoteStreams;
    pool.add(res);

    if (role !== 'operator') {
      sendSse(res, 'snapshot', latestRemoteSnapshot);
      broadcastPresence();
    } else {
      sendSse(res, 'operator_pin', { pin: remotePin });
      sendSse(res, 'presence', { connectedRemotes: remoteStreams.size });
      sendSse(res, 'stage_presence', { connectedStageScreens: stageStreams.size });
      sendSse(res, 'camera_status', getCameraStatusPayload());
      sendSse(res, 'emet_auth_state', buildEmetAuthSnapshot());
    }

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      pool.delete(res);
      if (role !== 'operator') {
        broadcastPresence();
      }
    });
  });

  app.post('/api/remote/state', (req: Request, res: Response) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    if (req.body !== null && req.body !== undefined && typeof req.body !== 'object') {
      res.status(400).json({ error: 'Snapshot inválido.' });
      return;
    }
    latestRemoteSnapshot = req.body ?? null;
    for (const client of remoteStreams) {
      sendSse(client, 'snapshot', latestRemoteSnapshot);
    }
    res.json({ ok: true, connectedRemotes: remoteStreams.size });
  });

  // Read-only LAN SSE Hub for External Stage Return Screens (Musicians, Pulpit, General)
  app.get('/api/stage/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    stageStreams.add(res);
    if (latestStagePayload) {
      sendSse(res, 'stage_payload', latestStagePayload);
    }
    broadcastStagePresence();

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      stageStreams.delete(res);
      broadcastStagePresence();
    });
  });

  app.post('/api/stage/state', (req: Request, res: Response) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    const body = req.body;
    if (!body || typeof body !== 'object' || !('liveState' in body)) {
      res.status(400).json({ error: 'Payload de retorno de palco inválido.' });
      return;
    }
    latestStagePayload = body;
    for (const client of stageStreams) {
      sendSse(client, 'stage_payload', latestStagePayload);
    }
    res.json({ ok: true, connectedStageScreens: stageStreams.size });
  });

  app.post('/api/remote/command', (req: Request, res: Response) => {
    const { pin, command } = (req.body ?? {}) as { pin?: string; command?: { action?: string; index?: number } };
    const check = verifyRemotePin(req, String(pin ?? ''));
    if (!check.ok) {
      res
        .status(check.rateLimited ? 429 : 401)
        .json({ error: check.rateLimited ? 'Muitas tentativas de PIN. Aguarde alguns minutos.' : 'PIN inválido.' });
      return;
    }
    const allowed = new Set([
      'NEXT',
      'PREV',
      'JUMP',
      'TOGGLE_BLACKOUT',
      'TOGGLE_CLEAR',
      'TOGGLE_LOGO',
      'CLEAR_LIVE',
      'SELECT_SERVICE',
      'ACTIVATE_SERVICE_ITEM',
      'NEXT_SERVICE_ITEM',
      'PROJECT_SONG',
      'IMPORT_AND_PROJECT_SONG',
      'PROJECT_BIBLE',
      'TOGGLE_AUTO_SPLIT',
      'PROJECT_OUTLINE',
      'PROJECT_SERMON_SLIDE',
      'PROJECT_MEDIA',
      'MEDIA_CONTROL',
      'PROJECT_PIX',
      'PROJECT_INSTAGRAM',
      'PROJECT_NOTICE',
      'SET_LOWER_THIRD',
      'TOGGLE_CAROUSEL',
      'SET_COUNTDOWN',
      'PREACHER_TIMER',
      'SEND_STAGE_ALERT',
      'SET_LIVE_CAMERA',
      'IG_LIVE_UPDATE_CONFIG',
      'IG_LIVE_START',
      'IG_LIVE_STOP',
      'UPDATE_SETTINGS',
      'DMX_TRIGGER_SCENE',
      'DMX_TOGGLE_BLACKOUT',
      'DMX_SET_MASTER',
      'DMX_SET_FADE',
      'DMX_SET_SCOPE_COLOR',
      'DMX_SAVE_SCENE',
      'DMX_UPDATE_SCENE',
      'DMX_DELETE_SCENE',
      'DMX_TOGGLE_CHASE',
      'DMX_SAVE_CHASE',
      'DMX_DELETE_CHASE',
      'DMX_SET_AUTOMATION',
      'ESCALAS_TOGGLE_ASSIGNMENT',
    ]);
    if (!command || typeof command.action !== 'string' || !allowed.has(command.action)) {
      res.status(400).json({ error: 'Comando inválido.' });
      return;
    }
    for (const op of operatorStreams) {
      sendSse(op, 'command', command);
    }
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Live Camera MJPEG Relay (Phone Wi-Fi Camera & Local PC Webcam -> Telão)
  // ---------------------------------------------------------------------------
  let latestCameraFrame: Buffer | null = null;
  let cameraFeedState: {
    active: boolean;
    source: 'remote' | 'local';
    label: string;
    updatedAt: number;
    frameSeq: number;
  } = {
    active: false,
    source: 'remote',
    label: '',
    updatedAt: 0,
    frameSeq: 0,
  };
  const cameraStreamClients = new Set<Response>();

  const getCameraStatusPayload = () => {
    if (cameraFeedState.active && Date.now() - cameraFeedState.updatedAt > 6000) {
      cameraFeedState.active = false;
    }
    return { ...cameraFeedState };
  };

  const broadcastCameraStatus = () => {
    const payload = getCameraStatusPayload();
    for (const op of operatorStreams) {
      sendSse(op, 'camera_status', payload);
    }
  };

  const cameraStaleTimer = setInterval(() => {
    if (cameraFeedState.active && Date.now() - cameraFeedState.updatedAt > 6000) {
      cameraFeedState.active = false;
      broadcastCameraStatus();
    }
  }, 3000);
  cameraStaleTimer.unref?.();

  const MJPEG_CRLF = Buffer.from('\r\n');

  const writeMjpegFrame = (client: Response, frame: Buffer) => {
    const header = Buffer.from(
      `--lumina-frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${frame.length}\r\n\r\n`
    );
    client.write(Buffer.concat([header, frame, MJPEG_CRLF]));
  };

  // Lightweight local LAN WebRTC signaling for 30-60 FPS hardware-encoded Live Camera
  interface RtcBroadcasterInfo {
    sessionId: string;
    source: 'remote' | 'local';
    label: string;
    updatedAt: number;
  }
  interface RtcSignalMessage {
    from?: string;
    sessionId?: string;
    type: string;
    payload: unknown;
  }
  let rtcBroadcaster: RtcBroadcasterInfo | null = null;
  let rtcToBroadcaster: RtcSignalMessage[] = [];
  const rtcToViewer = new Map<string, RtcSignalMessage[]>();

  const getActiveRtcBroadcaster = (): RtcBroadcasterInfo | null => {
    if (rtcBroadcaster && Date.now() - rtcBroadcaster.updatedAt > 12000) {
      rtcBroadcaster = null;
      rtcToBroadcaster = [];
      rtcToViewer.clear();
    }
    return rtcBroadcaster;
  };

  app.post(
    '/api/camera/frame',
    express.raw({
      type: ['image/jpeg', 'image/webp', 'application/octet-stream'],
      limit: '2mb',
    }),
    (req: Request, res: Response) => {
      const source = req.query.source === 'local' ? 'local' : 'remote';
      if (source === 'local') {
        if (!isOperatorCaller(req)) {
          res.status(403).json({ error: 'Apenas o operador pode enviar câmera local.' });
          return;
        }
      } else {
        const check = verifyRemotePin(req, String(req.query.pin ?? ''));
        if (!check.ok) {
          res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
          return;
        }
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Frame inválido.' });
        return;
      }

      const label = String(req.query.label ?? (source === 'remote' ? 'Celular (Wi-Fi)' : 'Câmera do PC')).slice(
        0,
        64
      );
      const wasActive = cameraFeedState.active;
      const changedMeta =
        !wasActive || cameraFeedState.source !== source || cameraFeedState.label !== label;

      latestCameraFrame = req.body;
      cameraFeedState = {
        active: true,
        source,
        label,
        updatedAt: Date.now(),
        frameSeq: cameraFeedState.frameSeq + 1,
      };

      for (const client of cameraStreamClients) {
        try {
          if (client.writableEnded || client.destroyed) {
            cameraStreamClients.delete(client);
            continue;
          }
          // Drop frame for congested/slow clients so they always jump to the latest live frame
          if (client.writableLength > 0) {
            continue;
          }
          writeMjpegFrame(client, req.body);
        } catch {
          cameraStreamClients.delete(client);
        }
      }

      if (changedMeta) {
        broadcastCameraStatus();
      }

      res.json({ ok: true, mjpegListeners: cameraStreamClients.size });
    }
  );

  app.post('/api/camera/stop', (req: Request, res: Response) => {
    const source = req.query.source === 'local' ? 'local' : req.query.source === 'remote' ? 'remote' : null;
    if (source === 'remote') {
      const check = verifyRemotePin(req, String(req.query.pin ?? ''));
      if (!check.ok) {
        res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
        return;
      }
    } else if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Apenas o operador pode encerrar a câmera local.' });
      return;
    }
    if (!source || cameraFeedState.source === source) {
      cameraFeedState.active = false;
      latestCameraFrame = null;
      broadcastCameraStatus();
    }
    if (!source || rtcBroadcaster?.source === source) {
      rtcBroadcaster = null;
      rtcToBroadcaster = [];
      rtcToViewer.clear();
    }
    res.json({ ok: true });
  });

  app.get('/api/camera/status', (_req: Request, res: Response) => {
    res.json(getCameraStatusPayload());
  });

  app.get('/api/camera/latest.jpg', (_req: Request, res: Response) => {
    if (!latestCameraFrame || !getCameraStatusPayload().active) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.send(latestCameraFrame);
  });

  app.get('/api/camera/stream', (req: Request, res: Response) => {
    req.socket?.setNoDelay?.(true);
    res.socket?.setNoDelay?.(true);
    res.setHeader('Content-Type', 'multipart/x-mixed-replace; boundary=lumina-frame');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    cameraStreamClients.add(res);
    if (latestCameraFrame && getCameraStatusPayload().active) {
      try {
        writeMjpegFrame(res, latestCameraFrame);
      } catch {
        cameraStreamClients.delete(res);
        return;
      }
    }

    req.on('close', () => {
      cameraStreamClients.delete(res);
    });
  });

  app.post('/api/camera/rtc/broadcaster', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const source: 'remote' | 'local' = body.source === 'local' ? 'local' : 'remote';
    if (source === 'local') {
      if (!isOperatorCaller(req)) {
        res.status(403).json({ error: 'Apenas o operador pode transmitir câmera local.' });
        return;
      }
    } else {
      const check = verifyRemotePin(req, String(body.pin ?? ''));
      if (!check.ok) {
        res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
        return;
      }
    }
    const sessionId = String(body.sessionId ?? '').slice(0, 64);
    if (!sessionId) {
      res.status(400).json({ error: 'sessionId obrigatório.' });
      return;
    }
    const label = String(body.label ?? (source === 'remote' ? 'Celular (Wi-Fi)' : 'Câmera do PC')).slice(
      0,
      64
    );

    if (rtcBroadcaster?.sessionId !== sessionId) {
      rtcToBroadcaster = [];
      rtcToViewer.clear();
    }
    rtcBroadcaster = { sessionId, source, label, updatedAt: Date.now() };

    const wasActive = cameraFeedState.active;
    const changedMeta =
      !wasActive || cameraFeedState.source !== source || cameraFeedState.label !== label;
    cameraFeedState = {
      active: true,
      source,
      label,
      updatedAt: Date.now(),
      frameSeq: cameraFeedState.frameSeq + 1,
    };
    if (changedMeta) {
      broadcastCameraStatus();
    }

    res.json({ ok: true, mjpegListeners: cameraStreamClients.size });
  });

  app.post('/api/camera/rtc/stop', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const sessionId = String(body.sessionId ?? '');
    const pinOk = body.pin ? safeEqualSecret(String(body.pin), remotePin) : false;
    const matchesActiveSession = Boolean(sessionId && rtcBroadcaster?.sessionId === sessionId);
    if (!isOperatorCaller(req) && !pinOk && !matchesActiveSession) {
      res.status(403).json({ error: 'Não autorizado.' });
      return;
    }
    if (!sessionId || rtcBroadcaster?.sessionId === sessionId) {
      rtcBroadcaster = null;
      rtcToBroadcaster = [];
      rtcToViewer.clear();
    }
    res.json({ ok: true });
  });

  app.post('/api/camera/rtc/viewer-join', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const viewerId = String(body.viewerId ?? '').slice(0, 64);
    if (!viewerId) {
      res.status(400).json({ error: 'viewerId obrigatório.' });
      return;
    }
    const active = getActiveRtcBroadcaster();
    if (!active) {
      res.json({ ok: true, broadcaster: null });
      return;
    }
    if (rtcToViewer.size >= 64 && !rtcToViewer.has(viewerId)) {
      const oldest = rtcToViewer.keys().next().value;
      if (oldest !== undefined) rtcToViewer.delete(oldest);
    }
    rtcToViewer.set(viewerId, []);
    rtcToBroadcaster.push({ from: viewerId, type: 'viewer_join', payload: null });
    if (rtcToBroadcaster.length > 200) rtcToBroadcaster.shift();
    res.json({
      ok: true,
      broadcaster: { sessionId: active.sessionId, source: active.source, label: active.label },
    });
  });

  app.post('/api/camera/rtc/signal', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const role = body.role === 'broadcaster' ? 'broadcaster' : 'viewer';
    const sessionId = String(body.sessionId ?? '').slice(0, 64);
    const viewerId = String(body.viewerId ?? '').slice(0, 64);
    const type = String(body.type ?? '').slice(0, 32);
    const payload = body.payload ?? null;
    if (!viewerId || !type) {
      res.status(400).json({ error: 'Sinal inválido.' });
      return;
    }

    if (role === 'broadcaster') {
      const active = getActiveRtcBroadcaster();
      if (!active || active.sessionId !== sessionId) {
        res.status(403).json({ error: 'Sessão de transmissão inválida.' });
        return;
      }
      if (rtcToViewer.size >= 64 && !rtcToViewer.has(viewerId)) {
        const oldest = rtcToViewer.keys().next().value;
        if (oldest !== undefined) rtcToViewer.delete(oldest);
      }
      const queue = rtcToViewer.get(viewerId) ?? [];
      queue.push({ sessionId, type, payload });
      if (queue.length > 120) queue.shift();
      rtcToViewer.set(viewerId, queue);
    } else {
      const active = getActiveRtcBroadcaster();
      if (active && (!sessionId || active.sessionId === sessionId)) {
        rtcToBroadcaster.push({ from: viewerId, type, payload });
        if (rtcToBroadcaster.length > 200) rtcToBroadcaster.shift();
      }
    }
    res.json({ ok: true });
  });

  app.get('/api/camera/rtc/poll', (req: Request, res: Response) => {
    const role = req.query.role === 'broadcaster' ? 'broadcaster' : 'viewer';
    const active = getActiveRtcBroadcaster();

    if (role === 'broadcaster') {
      const sessionId = String(req.query.sessionId ?? '');
      if (active && active.sessionId === sessionId) {
        active.updatedAt = Date.now();
        // Keep camera feed active while WebRTC is broadcasting even if MJPEG upload is paused
        const wasActive = cameraFeedState.active;
        cameraFeedState.active = true;
        cameraFeedState.source = active.source;
        cameraFeedState.label = active.label;
        cameraFeedState.updatedAt = Date.now();
        if (!wasActive) broadcastCameraStatus();

        const messages = rtcToBroadcaster;
        rtcToBroadcaster = [];
        res.json({ messages, mjpegListeners: cameraStreamClients.size });
        return;
      }
      res.json({ messages: [], mjpegListeners: cameraStreamClients.size });
      return;
    }

    const viewerId = String(req.query.viewerId ?? '');
    const messages = rtcToViewer.get(viewerId) ?? [];
    if (messages.length > 0) {
      rtcToViewer.set(viewerId, []);
    }
    res.json({
      messages,
      broadcaster: active
        ? { sessionId: active.sessionId, source: active.source, label: active.label }
        : null,
    });
  });

  // ---------------------------------------------------------------------------
  // PC -> Phone 9:16 Live Return Preview Relay (dedicated WebRTC + tiny JPEG fallback)
  // ---------------------------------------------------------------------------
  let igPreviewBroadcaster: { sessionId: string; source: 'local'; label: string; updatedAt: number } | null = null;
  let igPreviewToBroadcaster: Array<{ from: string; type: string; payload: unknown }> = [];
  const igPreviewToViewer = new Map<string, Array<{ sessionId: string; type: string; payload: unknown }>>();
  const igPreviewViewerSeen = new Map<string, number>();
  let latestIgPreviewFrame: Buffer | null = null;

  const getActiveIgPreviewBroadcaster = () => {
    if (igPreviewBroadcaster && Date.now() - igPreviewBroadcaster.updatedAt > 12000) {
      igPreviewBroadcaster = null;
      igPreviewToBroadcaster = [];
      igPreviewToViewer.clear();
    }
    return igPreviewBroadcaster;
  };

  const countActiveIgPreviewViewers = () => {
    const now = Date.now();
    for (const [vid, ts] of igPreviewViewerSeen.entries()) {
      if (now - ts > 4500) {
        igPreviewViewerSeen.delete(vid);
        igPreviewToViewer.delete(vid);
      }
    }
    return igPreviewViewerSeen.size;
  };

  app.post(
    '/api/ig-preview/frame',
    express.raw({
      type: ['image/jpeg', 'image/webp', 'application/octet-stream'],
      limit: '512kb',
    }),
    (req: Request, res: Response) => {
      if (!isOperatorCaller(req)) {
        res.status(403).json({ error: 'Apenas o operador pode enviar prévia.' });
        return;
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Frame inválido.' });
        return;
      }
      latestIgPreviewFrame = req.body;
      res.json({ ok: true, activeViewers: countActiveIgPreviewViewers() });
    }
  );

  app.get('/api/ig-preview/latest.jpg', (req: Request, res: Response) => {
    const check = verifyRemotePin(req, String(req.query.pin ?? ''));
    if (!check.ok) {
      res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
      return;
    }
    if (!latestIgPreviewFrame) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.send(latestIgPreviewFrame);
  });

  app.post('/api/ig-preview/rtc/broadcaster', (req: Request, res: Response) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Apenas o operador pode transmitir prévia.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const sessionId = String(body.sessionId ?? '').slice(0, 64);
    if (!sessionId) {
      res.status(400).json({ error: 'sessionId obrigatório.' });
      return;
    }
    if (!igPreviewBroadcaster || igPreviewBroadcaster.sessionId !== sessionId) {
      igPreviewToBroadcaster = [];
      igPreviewToViewer.clear();
    }
    igPreviewBroadcaster = {
      sessionId,
      source: 'local',
      label: String(body.label ?? 'Prévia Live IG').slice(0, 64),
      updatedAt: Date.now(),
    };
    res.json({ ok: true, mjpegListeners: 0, activeViewers: countActiveIgPreviewViewers() });
  });

  app.post('/api/ig-preview/rtc/stop', (req: Request, res: Response) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Apenas o operador pode encerrar prévia.' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const sessionId = String(body.sessionId ?? '');
    if (!sessionId || igPreviewBroadcaster?.sessionId === sessionId) {
      igPreviewBroadcaster = null;
      igPreviewToBroadcaster = [];
      igPreviewToViewer.clear();
    }
    res.json({ ok: true });
  });

  app.post('/api/ig-preview/rtc/viewer-join', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const check = verifyRemotePin(req, String(body.pin ?? ''));
    if (!check.ok) {
      res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
      return;
    }
    const viewerId = String(body.viewerId ?? '').slice(0, 64);
    if (!viewerId) {
      res.status(400).json({ error: 'viewerId obrigatório.' });
      return;
    }
    if (igPreviewViewerSeen.size >= 64 && !igPreviewViewerSeen.has(viewerId)) {
      const oldest = igPreviewViewerSeen.keys().next().value;
      if (oldest !== undefined) {
        igPreviewViewerSeen.delete(oldest);
        igPreviewToViewer.delete(oldest);
      }
    }
    igPreviewViewerSeen.set(viewerId, Date.now());
    const active = getActiveIgPreviewBroadcaster();
    if (!active) {
      res.json({ ok: true, broadcaster: null });
      return;
    }
    igPreviewToViewer.set(viewerId, []);
    igPreviewToBroadcaster.push({ from: viewerId, type: 'viewer_join', payload: null });
    if (igPreviewToBroadcaster.length > 200) igPreviewToBroadcaster.shift();
    res.json({
      ok: true,
      broadcaster: { sessionId: active.sessionId, source: active.source, label: active.label },
    });
  });

  app.post('/api/ig-preview/rtc/signal', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const role = body.role === 'broadcaster' ? 'broadcaster' : 'viewer';
    if (role === 'broadcaster') {
      if (!isOperatorCaller(req)) {
        res.status(403).json({ error: 'Apenas o operador pode sinalizar prévia.' });
        return;
      }
    } else {
      const check = verifyRemotePin(req, String(body.pin ?? ''));
      if (!check.ok) {
        res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
        return;
      }
    }
    const sessionId = String(body.sessionId ?? '').slice(0, 64);
    const viewerId = String(body.viewerId ?? '').slice(0, 64);
    const type = String(body.type ?? '').slice(0, 32);
    const payload = body.payload !== undefined ? body.payload : null;
    if (!viewerId || !type) {
      res.status(400).json({ error: 'Sinal inválido.' });
      return;
    }

    if (role === 'broadcaster') {
      const queue = igPreviewToViewer.get(viewerId) ?? [];
      queue.push({ sessionId, type, payload });
      if (queue.length > 120) queue.shift();
      igPreviewToViewer.set(viewerId, queue);
    } else {
      igPreviewViewerSeen.set(viewerId, Date.now());
      const active = getActiveIgPreviewBroadcaster();
      if (active && (!sessionId || active.sessionId === sessionId)) {
        igPreviewToBroadcaster.push({ from: viewerId, type, payload });
        if (igPreviewToBroadcaster.length > 200) igPreviewToBroadcaster.shift();
      }
    }
    res.json({ ok: true });
  });

  app.get('/api/ig-preview/rtc/poll', (req: Request, res: Response) => {
    const role = req.query.role === 'broadcaster' ? 'broadcaster' : 'viewer';
    const active = getActiveIgPreviewBroadcaster();

    if (role === 'broadcaster') {
      const sessionId = String(req.query.sessionId ?? '');
      const activeViewers = countActiveIgPreviewViewers();
      if (active && active.sessionId === sessionId) {
        active.updatedAt = Date.now();
        const messages = igPreviewToBroadcaster;
        igPreviewToBroadcaster = [];
        res.json({ messages, mjpegListeners: 0, activeViewers });
        return;
      }
      res.json({ messages: [], mjpegListeners: 0, activeViewers });
      return;
    }

    const check = verifyRemotePin(req, String(req.query.pin ?? ''));
    if (!check.ok) {
      res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
      return;
    }
    const viewerId = String(req.query.viewerId ?? '');
    if (viewerId) {
      igPreviewViewerSeen.set(viewerId, Date.now());
    }
    const messages = igPreviewToViewer.get(viewerId) ?? [];
    if (messages.length > 0) {
      igPreviewToViewer.set(viewerId, []);
    }
    res.json({
      messages,
      broadcaster: active
        ? { sessionId: active.sessionId, source: active.source, label: active.label }
        : null,
    });
  });

  // ---------------------------------------------------------------------------
  // Emet App LAN Bridge (Auto-Discovery + Mandatory Operator Authorization)
  // ---------------------------------------------------------------------------
  interface EmetPairRequestRecord {
    requestId: string;
    clientId: string;
    deviceName: string;
    ip: string;
    status: 'pending' | 'approved' | 'rejected';
    token?: string;
    createdAt: number;
    updatedAt: number;
  }

  interface EmetAuthorizedRecord {
    token: string;
    clientId: string;
    deviceName: string;
    ip: string;
    approvedAt: number;
    lastSeenAt: number;
  }

  const EMET_DISCOVERY_UDP_PORT = 37920;
  const emetPairRequests = new Map<string, EmetPairRequestRecord>();
  const emetAuthorizedClients = new Map<string, EmetAuthorizedRecord>();

  const buildEmetAuthSnapshot = () => ({
    operatorKey: emetOperatorSecret,
    pending: Array.from(emetPairRequests.values())
      .filter((r) => r.status === 'pending')
      .sort((a, b) => a.createdAt - b.createdAt)
      .map(({ requestId, clientId, deviceName, ip, createdAt }) => ({
        requestId,
        clientId,
        deviceName,
        ip,
        createdAt,
      })),
    authorized: Array.from(emetAuthorizedClients.values())
      .sort((a, b) => b.approvedAt - a.approvedAt)
      .map(({ clientId, deviceName, ip, approvedAt, lastSeenAt }) => ({
        clientId,
        deviceName,
        ip,
        approvedAt,
        lastSeenAt,
      })),
  });

  const broadcastEmetAuthState = () => {
    const snap = buildEmetAuthSnapshot();
    for (const op of operatorStreams) {
      sendSse(op, 'emet_auth_state', snap);
    }
  };

  const extractClientIp = (req: Request): string => {
    const forwarded = req.headers['x-forwarded-for'];
    const raw = Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === 'string'
        ? forwarded.split(',')[0]
        : req.ip || req.socket.remoteAddress || '';
    return String(raw).replace(/^::ffff:/, '').trim() || 'Rede Local';
  };

  const extractEmetToken = (req: Request): string => {
    const auth = String(req.headers.authorization ?? '').trim();
    if (auth.toLowerCase().startsWith('bearer ')) {
      return auth.slice(7).trim();
    }
    const headerTok = String(req.headers['x-emet-token'] ?? '').trim();
    if (headerTok) return headerTok;
    const bodyTok =
      req.body && typeof req.body === 'object' && 'token' in req.body
        ? String((req.body as { token?: unknown }).token ?? '').trim()
        : '';
    return bodyTok;
  };

  const getAuthorizedEmetClient = (req: Request): EmetAuthorizedRecord | null => {
    const token = extractEmetToken(req);
    if (!token) return null;
    const client = emetAuthorizedClients.get(token);
    if (!client) return null;
    client.lastSeenAt = Date.now();
    return client;
  };

  const requireAuthorizedEmet = (req: Request, res: Response): EmetAuthorizedRecord | null => {
    const client = getAuthorizedEmetClient(req);
    if (!client) {
      res.status(401).json({
        ok: false,
        code: 'UNAUTHORIZED',
        error:
          'Conexão remota do Emet não autorizada. Solicite autorização em POST /api/emet/pair e peça ao operador do Lumina para aprovar.',
      });
      return null;
    }
    return client;
  };

  // Operator-only pairing management routes (no wildcard CORS)
  const isOperatorAuthorized = (req: Request): boolean => {
    return safeEqualSecret(String(req.headers['x-operator-key'] ?? ''), emetOperatorSecret);
  };

  app.get('/api/emet/clients', (req: Request, res: Response) => {
    if (!isOperatorAuthorized(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    res.json(buildEmetAuthSnapshot());
  });

  app.post('/api/emet/authorize', (req: Request, res: Response) => {
    if (!isOperatorAuthorized(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    const { requestId, approved } = (req.body ?? {}) as {
      requestId?: string;
      approved?: boolean;
    };
    const record = emetPairRequests.get(String(requestId ?? ''));
    if (!record) {
      res.status(404).json({ error: 'Solicitação de conexão não encontrada.' });
      return;
    }
    record.updatedAt = Date.now();
    if (approved) {
      // Revoke any previous token for the same clientId so each approval issues a clean token
      for (const [tok, existing] of emetAuthorizedClients.entries()) {
        if (existing.clientId === record.clientId) {
          emetAuthorizedClients.delete(tok);
        }
      }
      const token = crypto.randomBytes(24).toString('hex');
      record.status = 'approved';
      record.token = token;
      emetAuthorizedClients.set(token, {
        token,
        clientId: record.clientId,
        deviceName: record.deviceName,
        ip: record.ip,
        approvedAt: Date.now(),
        lastSeenAt: Date.now(),
      });
    } else {
      record.status = 'rejected';
      record.token = undefined;
    }
    broadcastEmetAuthState();
    res.json({ ok: true, status: record.status });
  });

  app.post('/api/emet/revoke', (req: Request, res: Response) => {
    if (!isOperatorAuthorized(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    const { clientId } = (req.body ?? {}) as { clientId?: string };
    const target = String(clientId ?? '');
    for (const [tok, client] of emetAuthorizedClients.entries()) {
      if (client.clientId === target) {
        emetAuthorizedClients.delete(tok);
      }
    }
    for (const reqRecord of emetPairRequests.values()) {
      if (reqRecord.clientId === target && reqRecord.status === 'approved') {
        reqRecord.status = 'rejected';
        reqRecord.token = undefined;
        reqRecord.updatedAt = Date.now();
      }
    }
    broadcastEmetAuthState();
    res.json({ ok: true });
  });

  // Public Emet Bridge routes (CORS + PNA enabled for LAN auto-discovery and pairing)
  const emetCors = (req: Request, res: Response, next: () => void) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Emet-Token, X-Lumina-Pin'
    );
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };

  app.use('/api/emet/discover', emetCors);
  app.use('/api/emet/status', emetCors);
  app.use('/api/emet/pair', emetCors);
  app.use('/api/emet/outline', emetCors);
  app.use('/api/emet/project-verse', emetCors);
  app.use('/api/emet/project-slide', emetCors);
  app.use('/api/emet/command', emetCors);

  const buildDiscoveryPayload = (client: EmetAuthorizedRecord | null) => ({
    ok: true,
    app: 'Lumina Worship',
    protocol: 'emet-bridge-v1',
    pairingRequired: true,
    authorized: Boolean(client),
    port: PORT,
    discoveryUdpPort: EMET_DISCOVERY_UDP_PORT,
    lanUrls: getLanUrls(PORT),
    operatorConnected: operatorStreams.size > 0,
    translations: Array.from(SUPPORTED_BIBLE_TRANSLATIONS),
    liveSnapshot: client ? latestRemoteSnapshot : null,
  });

  app.get('/api/emet/discover', (req: Request, res: Response) => {
    const client = getAuthorizedEmetClient(req);
    res.json(buildDiscoveryPayload(client));
  });

  app.get('/api/emet/status', (req: Request, res: Response) => {
    const client = getAuthorizedEmetClient(req);
    res.json(buildDiscoveryPayload(client));
  });

  app.post('/api/emet/pair', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { clientId?: string; deviceName?: string };
    const ip = extractClientIp(req);
    const clientId =
      String(body.clientId ?? '').trim().slice(0, 80) ||
      `emet-${crypto.createHash('sha1').update(ip).digest('hex').slice(0, 10)}`;
    const deviceName = String(body.deviceName ?? '').trim().slice(0, 60) || `Emet (${ip})`;

    // Always require explicit operator authorization for every connection attempt
    const existingPending = Array.from(emetPairRequests.values()).find(
      (r) => r.clientId === clientId && r.status === 'pending' && Date.now() - r.createdAt < 120000
    );
    if (existingPending) {
      existingPending.deviceName = deviceName;
      existingPending.ip = ip;
      existingPending.updatedAt = Date.now();
      res.status(202).json({
        ok: true,
        status: 'pending',
        requestId: existingPending.requestId,
        clientId,
        deviceName,
      });
      return;
    }

    const requestId = crypto.randomUUID();
    const record: EmetPairRequestRecord = {
      requestId,
      clientId,
      deviceName,
      ip,
      status: 'pending',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    emetPairRequests.set(requestId, record);
    // Keep map bounded
    if (emetPairRequests.size > 50) {
      const oldestKey = emetPairRequests.keys().next().value;
      if (oldestKey) emetPairRequests.delete(oldestKey);
    }

    for (const op of operatorStreams) {
      sendSse(op, 'emet_pair_request', {
        requestId,
        clientId,
        deviceName,
        ip,
        createdAt: record.createdAt,
      });
    }
    broadcastEmetAuthState();

    res.status(202).json({
      ok: true,
      status: 'pending',
      requestId,
      clientId,
      deviceName,
    });
  });

  app.get('/api/emet/pair/:requestId', (req: Request, res: Response) => {
    const requestId = String(req.params.requestId ?? '');
    const record = emetPairRequests.get(requestId);
    if (!record) {
      res.status(404).json({ ok: false, status: 'expired', error: 'Solicitação não encontrada.' });
      return;
    }
    if (record.status === 'approved' && record.token) {
      res.json({
        ok: true,
        status: 'approved',
        requestId: record.requestId,
        clientId: record.clientId,
        deviceName: record.deviceName,
        token: record.token,
      });
      return;
    }
    if (record.status === 'rejected') {
      res.status(403).json({
        ok: false,
        status: 'rejected',
        requestId: record.requestId,
        error: 'Conexão recusada ou revogada pelo operador do Lumina.',
      });
      return;
    }
    res.json({
      ok: true,
      status: 'pending',
      requestId: record.requestId,
      clientId: record.clientId,
      deviceName: record.deviceName,
    });
  });

  app.post('/api/emet/outline', (req: Request, res: Response) => {
    if (!requireAuthorizedEmet(req, res)) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = String(body.title ?? '').trim();
    if (!title) {
      res.status(400).json({ error: 'Campo "title" obrigatório para enviar esboço.' });
      return;
    }
    for (const op of operatorStreams) {
      sendSse(op, 'emet_outline', body);
    }
    res.json({ ok: true, delivered: operatorStreams.size > 0 });
  });

  app.post('/api/emet/project-verse', (req: Request, res: Response) => {
    if (!requireAuthorizedEmet(req, res)) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const hasRef = typeof body.reference === 'string' && body.reference.trim().length > 0;
    const hasCoords = Number.isInteger(Number(body.bookId)) && Number.isInteger(Number(body.chapter));
    if (!hasRef && !hasCoords) {
      res
        .status(400)
        .json({ error: 'Envie "reference" (ex: "Jo 3:16") ou "bookId" e "chapter".' });
      return;
    }
    for (const op of operatorStreams) {
      sendSse(op, 'emet_verse', body);
    }
    res.json({ ok: true, delivered: operatorStreams.size > 0 });
  });

  app.post('/api/emet/project-slide', (req: Request, res: Response) => {
    if (!requireAuthorizedEmet(req, res)) return;
    const body = (req.body ?? {}) as Record<string, unknown>;
    const headline = String(body.headline ?? '').trim();
    if (!headline) {
      res.status(400).json({ error: 'Campo "headline" obrigatório para projetar slide.' });
      return;
    }
    for (const op of operatorStreams) {
      sendSse(op, 'emet_slide', body);
    }
    res.json({ ok: true, delivered: operatorStreams.size > 0 });
  });

  app.post('/api/emet/command', (req: Request, res: Response) => {
    if (!requireAuthorizedEmet(req, res)) return;
    const body = (req.body ?? {}) as { action?: string; index?: number };
    const rawAction = String(body.action ?? '').toUpperCase();
    const aliasMap: Record<string, string> = {
      NEXT: 'NEXT',
      PREV: 'PREV',
      JUMP: 'JUMP',
      BLACKOUT: 'TOGGLE_BLACKOUT',
      TOGGLE_BLACKOUT: 'TOGGLE_BLACKOUT',
      CLEAR: 'TOGGLE_CLEAR',
      TOGGLE_CLEAR: 'TOGGLE_CLEAR',
      LOGO: 'TOGGLE_LOGO',
      TOGGLE_LOGO: 'TOGGLE_LOGO',
    };
    const mapped = aliasMap[rawAction];
    if (!mapped) {
      res.status(400).json({ error: 'Ação inválida.' });
      return;
    }
    const command =
      mapped === 'JUMP' && typeof body.index === 'number'
        ? { action: 'JUMP', index: body.index }
        : { action: mapped };
    for (const op of operatorStreams) {
      sendSse(op, 'command', command);
    }
    res.json({ ok: true, delivered: operatorStreams.size > 0 });
  });

  // LAN Wi-Fi full backup transfer (send / receive with temporary 6-digit code)
  registerBackupTransferRoutes(app, {
    getPort: () => PORT,
    getLanUrls,
    operatorStreams,
    sendSse,
  });

  // Direct mobile remote media upload (images & videos streamed to temp disk)
  registerRemoteMediaRoutes(app, {
    getRemotePin: () => remotePin,
    operatorStreams,
    sendSse,
  });

  // Start lightweight UDP broadcast discovery responder for instant auto-detection by Emet
  try {
    const udpSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    udpSocket.on('error', () => {
      // ignore UDP bind failure in restricted sandboxes
    });
    udpSocket.on('message', (msg, rinfo) => {
      const text = msg.toString('utf8').trim();
      if (!text.includes('LUMINA_DISCOVER') && !text.includes('lumina-worship')) return;
      const reply = Buffer.from(
        JSON.stringify({
          ok: true,
          app: 'Lumina Worship',
          protocol: 'emet-bridge-v1',
          pairingRequired: true,
          port: PORT,
          lanUrls: getLanUrls(PORT),
        })
      );
      udpSocket.send(reply, rinfo.port, rinfo.address, () => {});
    });
    udpSocket.bind(EMET_DISCOVERY_UDP_PORT, '0.0.0.0');
  } catch {
    // ignore UDP socket errors
  }

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    if (process.env.K_SERVICE) {
      process.env.DISABLE_HMR = 'true';
    }
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Lumina Worship server running at http://0.0.0.0:${PORT}`);
  });

  // Companion local LAN HTTPS server (allows mobile camera access on local Wi-Fi without cloud hosting)
  if (!process.env.K_SERVICE) {
    void (async () => {
      try {
        const lanIps = getLanIpv4Addresses();
        const altNames = [
          { type: 2 as const, value: 'localhost' },
          { type: 7 as const, ip: '127.0.0.1' },
          ...lanIps.map((ip) => ({ type: 7 as const, ip })),
        ];
        const pems = await selfsigned.generate(
          [{ name: 'commonName', value: 'Lumina Worship Local' }],
          {
            notAfterDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
            keySize: 2048,
            algorithm: 'sha256',
            extensions: [
              { name: 'basicConstraints', cA: false },
              { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
              { name: 'extKeyUsage', serverAuth: true },
              { name: 'subjectAltName', altNames },
            ],
          }
        );
        if (!pems?.private || !pems?.cert) return;

        const httpsServer = https.createServer({ key: pems.private, cert: pems.cert }, app);
        const preferredHttpsPort = PORT + 443;
        const tryListenHttps = (targetPort: number) => {
          httpsServer.once('error', (err: NodeJS.ErrnoException) => {
            if (err?.code === 'EADDRINUSE' && targetPort !== 0) {
              tryListenHttps(0);
            }
          });
          httpsServer.listen(targetPort, '0.0.0.0', () => {
            const addr = httpsServer.address();
            boundHttpsPort = typeof addr === 'object' && addr ? addr.port : targetPort;
            console.log(`Lumina Worship local HTTPS active at https://0.0.0.0:${boundHttpsPort}`);
          });
        };
        tryListenHttps(preferredHttpsPort);
      } catch {
        // Optional companion HTTPS server — ignore errors in restricted environments
      }
    })();
  }
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
