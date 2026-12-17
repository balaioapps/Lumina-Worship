import express from 'express';
import type { Request, Response } from 'express';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const TRANSLATION_SLUGS: Record<string, string> = {
  ARA: 'ARA',
  NTLH: 'NTLH',
};

interface CachedEntry<T> {
  data: T;
  expiresAt: number;
}

interface NviBookJson {
  abbrev: string;
  name?: string;
  chapters: string[][];
}

const bibleChapterCache = new Map<string, CachedEntry<unknown>>();
const lyricsSearchCache = new Map<string, CachedEntry<unknown>>();
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

let nviBooksPromise: Promise<NviBookJson[]> | null = null;

async function getNviBooks(): Promise<NviBookJson[]> {
  if (!nviBooksPromise) {
    nviBooksPromise = (async () => {
      const url = 'https://raw.githubusercontent.com/thiagobodruk/biblia/master/json/nvi.json';
      const resp = await fetchWithTimeout(
        url,
        { 'User-Agent': 'LuminaWorship/1.0', Accept: 'application/json' },
        15000
      );
      if (!resp.ok) {
        nviBooksPromise = null;
        throw new Error('Falha ao baixar base NVI.');
      }
      const rawText = (await resp.text()).replace(/^\uFEFF/, '');
      const parsed = JSON.parse(rawText) as NviBookJson[];
      if (!Array.isArray(parsed) || parsed.length < 66) {
        nviBooksPromise = null;
        throw new Error('Base NVI inválida.');
      }
      return parsed;
    })().catch((err) => {
      nviBooksPromise = null;
      throw err;
    });
  }
  return nviBooksPromise;
}

function stripHtml(raw: string): string {
  return raw
    .replace(/<S>\d+<\/S>/gi, '')
    .replace(/<sup>.*?<\/sup>/gi, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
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
  app.use(express.json({ limit: '2mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // Online Lyrics Search Proxy (LRCLIB — free, open, keyless, great Brazilian worship coverage)
  app.get('/api/lyrics/search', async (req: Request, res: Response) => {
    const query = String(req.query.q ?? '').trim();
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

      lyricsSearchCache.set(cacheKey, {
        data: cleaned,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });

      res.json({ results: cleaned, cached: false });
    } catch {
      res.status(504).json({ error: 'Tempo esgotado ao buscar letras online. Verifique sua conexão.' });
    }
  });

  // Bible Chapter Proxy (NVI full JSON + bolls.life ARA & NTLH — all 66 books)
  app.get('/api/bible/chapter/:translation/:bookId/:chapter', async (req: Request, res: Response) => {
    const translation = String(req.params.translation ?? '').toUpperCase();
    const bookId = Number(req.params.bookId);
    const chapter = Number(req.params.chapter);

    if (
      !['NVI', 'ARA', 'NTLH'].includes(translation) ||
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

    if (translation === 'NVI') {
      try {
        const books = await getNviBooks();
        const book = books[bookId - 1];
        const chVerses = book?.chapters?.[chapter - 1];
        if (!chVerses) {
          res.status(404).json({ error: 'Capítulo não encontrado na tradução NVI.' });
          return;
        }
        const verses = chVerses.map((text, idx) => ({
          verse: idx + 1,
          text: text.trim(),
        }));
        res.json({ translation, bookId, chapter, verses, cached: true });
        return;
      } catch {
        res.status(504).json({ error: 'Não foi possível carregar a tradução NVI no momento.' });
        return;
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

      bibleChapterCache.set(cacheKey, {
        data: verses,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });

      res.json({ translation, bookId, chapter, verses, cached: false });
    } catch {
      res.status(504).json({ error: 'Sem resposta do servidor bíblico. Usando acervo offline quando disponível.' });
    }
  });

  // Bible Keyword Search Proxy (NVI in-memory + bolls.life ARA & NTLH)
  app.get('/api/bible/search/:translation', async (req: Request, res: Response) => {
    const translation = String(req.params.translation ?? '').toUpperCase();
    const q = String(req.query.q ?? '').trim();

    if (!['NVI', 'ARA', 'NTLH'].includes(translation) || q.length < 3) {
      res.status(400).json({ error: 'Digite ao menos 3 caracteres para pesquisar na Bíblia.' });
      return;
    }

    if (translation === 'NVI') {
      try {
        const books = await getNviBooks();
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
                if (results.length >= 30) break outer;
              }
            }
          }
        }

        res.json({ translation, results });
        return;
      } catch {
        res.status(504).json({ error: 'Não foi possível pesquisar na tradução NVI no momento.' });
        return;
      }
    }

    const slug = TRANSLATION_SLUGS[translation];
    try {
      const url = `https://bolls.life/v2/find/${slug}?search=${encodeURIComponent(q)}&limit=30`;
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
  let remotePin = String(Math.floor(1000 + Math.random() * 9000));
  let latestRemoteSnapshot: unknown = null;
  const operatorStreams = new Set<Response>();
  const remoteStreams = new Set<Response>();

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

  const getLanUrls = (port: number): string[] => {
    const urls: string[] = [];
    const nets = os.networkInterfaces();
    for (const ifaceList of Object.values(nets)) {
      if (!ifaceList) continue;
      for (const addr of ifaceList) {
        if (addr.family === 'IPv4' && !addr.internal) {
          urls.push(`http://${addr.address}:${port}`);
        }
      }
    }
    return urls;
  };

  app.get('/api/remote/info', (_req: Request, res: Response) => {
    res.json({
      pin: remotePin,
      port: PORT,
      lanUrls: getLanUrls(PORT),
      connectedRemotes: remoteStreams.size,
    });
  });

  app.post('/api/remote/pin/rotate', (_req: Request, res: Response) => {
    remotePin = String(Math.floor(1000 + Math.random() * 9000));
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

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    if (role === 'remote' && pin !== remotePin) {
      sendSse(res, 'auth_error', { reason: 'invalid_pin' });
      res.end();
      return;
    }

    const pool = role === 'operator' ? operatorStreams : remoteStreams;
    pool.add(res);

    if (role === 'remote') {
      sendSse(res, 'snapshot', latestRemoteSnapshot);
      broadcastPresence();
    } else {
      sendSse(res, 'presence', { connectedRemotes: remoteStreams.size });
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
      if (role === 'remote') {
        broadcastPresence();
      }
    });
  });

  app.post('/api/remote/state', (req: Request, res: Response) => {
    latestRemoteSnapshot = req.body ?? null;
    for (const client of remoteStreams) {
      sendSse(client, 'snapshot', latestRemoteSnapshot);
    }
    res.json({ ok: true, connectedRemotes: remoteStreams.size });
  });

  app.post('/api/remote/command', (req: Request, res: Response) => {
    const { pin, command } = (req.body ?? {}) as { pin?: string; command?: { action?: string; index?: number } };
    if (String(pin ?? '') !== remotePin) {
      res.status(401).json({ error: 'PIN inválido.' });
      return;
    }
    const allowed = new Set([
      'NEXT',
      'PREV',
      'JUMP',
      'TOGGLE_BLACKOUT',
      'TOGGLE_CLEAR',
      'TOGGLE_LOGO',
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

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lumina Worship server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
