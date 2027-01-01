'use strict';

const { app, BrowserWindow, dialog, ipcMain, powerSaveBlocker, safeStorage, screen, session, shell } = require('electron');
const express = require('express');
const crypto = require('node:crypto');
const dgram = require('node:dgram');
const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const os = require('node:os');
const path = require('node:path');
const { registerBackupTransferRoutes } = require('./backupTransferRoutes.cjs');
const { registerRemoteMediaRoutes } = require('./remoteMediaRoutes.cjs');
const { registerSongSearchRoutes } = require('./songSearchRoutes.cjs');
const { registerAiDmxRoutes } = require('./aiDmxRoutes.cjs');
const { createInstagramLiveController } = require('./instagramLive.cjs');

let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch {
  autoUpdater = null;
}

let selfsigned = null;
try {
  selfsigned = require('selfsigned');
} catch {
  selfsigned = null;
}

const IS_DEV = process.env.ELECTRON_DEV === '1';
const DEV_URL = process.env.ELECTRON_DEV_URL || 'http://localhost:3000';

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

const TRANSLATION_ALIASES = {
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

function normalizeTranslationParam(raw) {
  const key = String(raw || '').trim().toUpperCase();
  return TRANSLATION_ALIASES[key] || key;
}

const TRANSLATION_SLUGS = {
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

const JSON_BIBLE_URLS = {
  NVI: 'https://raw.githubusercontent.com/thiagobodruk/biblia/master/json/nvi.json',
  ACF: 'https://raw.githubusercontent.com/thiagobodruk/biblia/master/json/acf.json',
};

const CACHE_TTL_MS = 1000 * 60 * 60 * 6;
const MAX_BIBLE_CACHE_ENTRIES = 400;
const MAX_SEARCH_CACHE_ENTRIES = 200;
const bibleChapterCache = new Map();
const lyricsSearchCache = new Map();
const jsonBiblePromises = new Map();

function setBoundedCache(cache, key, entry, maxSize) {
  if (cache.size >= maxSize && !cache.has(key)) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, entry);
}

let localServer = null;
let localHttpsServer = null;
let appBaseUrl = DEV_URL;
let mainWindow = null;
let projectorWindow = null;
let stageWindow = null;
let projectorDisplayId = null;
let stageDisplayId = null;

function stripHtml(raw) {
  return String(raw || '')
    .replace(/<S>\d+<\/S>/gi, '')
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSearch(raw) {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

async function fetchWithTimeout(url, headers, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { headers, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function getJsonBibleBooks(translation) {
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
    const parsed = JSON.parse(rawText);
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

/**
 * Starts an embedded local HTTP server inside the packaged Windows .exe so
 * BroadcastChannel, localStorage, IndexedDB, /api/lyrics, and /api/bible work
 * identically to the full-stack server with zero external dependencies.
 */
async function startEmbeddedServer() {
  const serverApp = express();
  serverApp.disable('x-powered-by');
  serverApp.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'geolocation=(), payment=(), usb=(), midi=*, bluetooth=*'
    );
    next();
  });
  const defaultJsonParser = express.json({ limit: '2mb' });
  serverApp.use((req, res, next) => {
    if (req.path === '/api/remote/workspace') {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });

  serverApp.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', desktop: true });
  });

  // Hidden sandboxed Chromium fallback for Cifra Club extraction when direct HTTPS fetch hits 403/WAF
  let cifraExtractQueue = Promise.resolve();
  const extractCifraViaHiddenWindow = (targetUrl) => {
    const run = async () => {
      const parsed = new URL(targetUrl);
      if (parsed.protocol !== 'https:' || parsed.hostname !== 'www.cifraclub.com.br') {
        throw new Error('Host inválido para extração de cifra.');
      }

      const hiddenWin = new BrowserWindow({
        show: false,
        width: 1024,
        height: 768,
        skipTaskbar: true,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true,
          webSecurity: true,
          backgroundThrottling: false,
        },
      });

      hiddenWin.webContents.setAudioMuted(true);
      hiddenWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      hiddenWin.webContents.on('will-navigate', (event, targetUrl) => {
        try {
          const next = new URL(targetUrl);
          if (next.protocol !== 'https:' || next.hostname !== 'www.cifraclub.com.br') {
            event.preventDefault();
          }
        } catch {
          event.preventDefault();
        }
      });

      try {
        await new Promise((resolve, reject) => {
          let settled = false;
          const timer = setTimeout(() => {
            if (!settled) {
              settled = true;
              reject(new Error('Timeout ao carregar página da cifra.'));
            }
          }, 11000);

          hiddenWin.webContents.once('did-finish-load', () => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolve();
            }
          });
          hiddenWin.webContents.once('did-fail-load', (_ev, code, desc) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              reject(new Error(`Falha ao carregar cifra (${code}): ${desc}`));
            }
          });

          hiddenWin
            .loadURL(parsed.toString(), {
              userAgent:
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            })
            .catch((err) => {
              if (!settled) {
                settled = true;
                clearTimeout(timer);
                reject(err);
              }
            });
        });

        try {
          const loadedUrl = new URL(hiddenWin.webContents.getURL());
          if (loadedUrl.protocol !== 'https:' || loadedUrl.hostname !== 'www.cifraclub.com.br') {
            throw new Error('Redirecionamento inesperado ao carregar cifra.');
          }
        } catch {
          throw new Error('Host inesperado ao carregar cifra.');
        }

        const extracted = await hiddenWin.webContents.executeJavaScript(
          `(() => {
            const tomEl = document.querySelector('#cifra_tom a') || document.querySelector('#cifra_tom');
            const musicalKey = tomEl ? String(tomEl.textContent || '').replace(/^tom:\\s*/i, '').trim() : '';
            const pres = Array.from(document.querySelectorAll('pre'));
            let best = null;
            let bestLen = 0;
            for (const p of pres) {
              const len = (p.textContent || '').length;
              if (len > bestLen) {
                bestLen = len;
                best = p;
              }
            }
            if (!best || bestLen < 25) return null;
            const clone = best.cloneNode(true);
            clone.querySelectorAll('.tablatura, [class*="tablatura"], [data-tab]').forEach((el) => el.remove());
            const raw = String(clone.textContent || '')
              .replace(/\u00a0/g, ' ')
              .replace(/\t/g, '    ')
              .replace(/\r\n/g, '\n')
              .replace(/^(?:[ \t]*\n)+|(?:\n[ \t]*)+$/g, '');
            return { musicalKey, chordSheet: raw };
          })()`,
          true
        );

        return extracted && typeof extracted === 'object' ? extracted : null;
      } finally {
        if (!hiddenWin.isDestroyed()) {
          hiddenWin.destroy();
        }
      }
    };

    const next = cifraExtractQueue.then(run, run);
    cifraExtractQueue = next.catch(() => {});
    return next;
  };

  // Unified Song & Chord Search Proxy (Cifra Club primary + hidden Chromium fallback + LRCLIB secondary)
  registerSongSearchRoutes(serverApp, { extractCifraViaHiddenWindow });

  serverApp.get('/api/bible/chapter/:translation/:bookId/:chapter', async (req, res) => {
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
        const chVerses = book && book.chapters && book.chapters[chapter - 1];
        if (!chVerses) {
          res.status(404).json({ error: `Capítulo não encontrado na tradução ${translation}.` });
          return;
        }
        const verses = chVerses.map((text, idx) => ({
          verse: idx + 1,
          text: String(text).trim(),
        }));
        res.json({ translation, bookId, chapter, verses, cached: true });
        return;
      } catch {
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

      const rawVerses = await upstream.json();
      const verses = rawVerses
        .filter((v) => typeof v.verse === 'number' && typeof v.text === 'string')
        .map((v) => ({ verse: v.verse, text: stripHtml(v.text) }))
        .sort((a, b) => a.verse - b.verse);

      setBoundedCache(
        bibleChapterCache,
        cacheKey,
        { data: verses, expiresAt: Date.now() + CACHE_TTL_MS },
        MAX_BIBLE_CACHE_ENTRIES
      );

      res.json({ translation, bookId, chapter, verses, cached: false });
    } catch {
      res.status(504).json({ error: 'Sem resposta do servidor bíblico. Usando acervo offline.' });
    }
  });

  const BOOK_CHAPTER_COUNTS = [
    50, 40, 27, 36, 34, 24, 21, 4, 31, 24, 22, 25, 29, 36, 10, 13, 10, 42, 150, 31,
    12, 8, 66, 52, 5, 48, 12, 14, 3, 9, 1, 4, 7, 3, 3, 3, 2, 14, 4,
    28, 16, 24, 21, 28, 16, 16, 13, 6, 6, 4, 4, 5, 3, 6, 4, 3, 1, 13, 5, 5,
    3, 5, 1, 1, 1, 22,
  ];

  serverApp.get('/api/bible/bundle/:translation', async (req, res) => {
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

  serverApp.get('/api/bible/book/:translation/:bookId', async (req, res) => {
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
        const chapters = {};
        ((book && book.chapters) || []).forEach((chVerses, cIdx) => {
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
    const totalChapters = BOOK_CHAPTER_COUNTS[bookId - 1] || 1;
    const chapters = {};
    const CONCURRENCY = 6;

    try {
      for (let start = 1; start <= totalChapters; start += CONCURRENCY) {
        const batchNums = [];
        for (let c = start; c < start + CONCURRENCY && c <= totalChapters; c++) {
          batchNums.push(c);
        }

        await Promise.all(
          batchNums.map(async (chapter) => {
            const cacheKey = `${translation}:${bookId}:${chapter}`;
            const cached = bibleChapterCache.get(cacheKey);
            if (cached && cached.expiresAt > Date.now()) {
              chapters[chapter] = cached.data;
              return;
            }

            const url = `https://bolls.life/get-chapter/${slug}/${bookId}/${chapter}/`;
            const upstream = await fetchWithTimeout(
              url,
              { 'User-Agent': 'LuminaWorship/1.0', Accept: 'application/json' },
              12000
            );
            if (!upstream.ok) {
              throw new Error(`HTTP ${upstream.status}`);
            }
            const rawVerses = await upstream.json();
            const verses = rawVerses
              .filter((v) => typeof v.verse === 'number' && typeof v.text === 'string')
              .map((v) => ({ verse: v.verse, text: stripHtml(v.text) }))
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

  serverApp.get('/api/bible/search/:translation', async (req, res) => {
    const translation = normalizeTranslationParam(req.params.translation);
    const q = String(req.query.q || '').trim().slice(0, 120);

    if (!SUPPORTED_BIBLE_TRANSLATIONS.has(translation) || q.length < 3) {
      res.status(400).json({ error: 'Digite ao menos 3 caracteres para pesquisar na Bíblia.' });
      return;
    }

    if (translation === 'NVI' || translation === 'ACF') {
      try {
        const books = await getJsonBibleBooks(translation);
        const needle = normalizeSearch(q);
        const results = [];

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
                  text: String(text).trim(),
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

      const payload = await upstream.json();
      const list = Array.isArray(payload) ? payload : payload.results || [];
      const results = list
        .filter((r) => typeof r.book === 'number' && typeof r.chapter === 'number' && typeof r.verse === 'number')
        .slice(0, 30)
        .map((r) => ({
          bookId: r.book,
          chapter: r.chapter,
          verse: r.verse,
          text: stripHtml(r.text),
        }));

      res.json({ translation, results });
    } catch {
      res.status(504).json({ error: 'Tempo esgotado na busca bíblica.' });
    }
  });

  // Wi-Fi Mobile Remote Control inside packaged Windows .exe
  let remotePin = String(crypto.randomInt(1000, 10000));
  const emetOperatorSecret = crypto.randomBytes(16).toString('hex');
  const safeEqualSecret = (a, b) => {
    const bufA = Buffer.from(String(a || ''), 'utf8');
    const bufB = Buffer.from(String(b || ''), 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  };
  const isLoopbackSocket = (req) => {
    const addr = String((req.socket && req.socket.remoteAddress) || '');
    return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
  };
  const isOperatorCaller = (req) => {
    const providedOpKey = String(req.headers['x-operator-key'] || '').trim();
    if (providedOpKey && safeEqualSecret(providedOpKey, emetOperatorSecret)) return true;
    if (!isLoopbackSocket(req)) return false;
    const referer = String(req.headers.referer || '');
    if (/[?&]mode=(remote|stage)\b/i.test(referer)) return false;
    return true;
  };
  registerAiDmxRoutes(serverApp, { isOperatorCaller });
  const PIN_WINDOW_MS = 5 * 60 * 1000;
  const PIN_MAX_FAILURES = 15;
  const pinFailuresByIp = new Map();
  const verifyRemotePin = (req, providedPin) => {
    const key = String((req.socket && req.socket.remoteAddress) || 'unknown').replace(/^::ffff:/, '');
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
  let latestRemoteSnapshot = null;
  let boundPort = 3791;
  let boundHttpsPort = null;
  let latestStagePayload = null;
  const operatorStreams = new Set();
  const remoteStreams = new Set();
  const advancedRemoteStreams = new Set();
  const stageStreams = new Set();
  const MAX_OPERATOR_STREAMS = 8;
  const MAX_REMOTE_STREAMS = 32;
  const MAX_STAGE_STREAMS = 24;
  const MAX_MJPEG_CLIENTS = 24;
  const WORKSPACE_SLICES = new Set(['library', 'media', 'studio', 'operations', 'settings']);
  const latestWorkspaceSlices = {};

  const sendSse = (res, event, data) => {
    if (!res || res.writableEnded || res.destroyed) return false;
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      return true;
    } catch {
      return false;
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

  const getLanIpv4Addresses = (preferredSubnet = null) => {
    const ranked = [];
    const nets = os.networkInterfaces();
    for (const [ifaceName, ifaceList] of Object.entries(nets)) {
      if (!ifaceList) continue;
      const lowerName = ifaceName.toLowerCase();
      const isVirtual =
        lowerName.includes('vethernet') ||
        lowerName.includes('virtualbox') ||
        lowerName.includes('vmware') ||
        lowerName.includes('wsl') ||
        lowerName.includes('docker') ||
        lowerName.includes('bluetooth') ||
        lowerName.includes('tailscale') ||
        lowerName.includes('zerotier');
      const isWifiOrEth =
        lowerName.includes('wi-fi') ||
        lowerName.includes('wifi') ||
        lowerName.includes('wlan') ||
        lowerName.includes('wireless') ||
        lowerName.includes('ethernet') ||
        lowerName.includes('eth') ||
        lowerName.includes('en');

      for (const addr of ifaceList) {
        if (addr.family !== 'IPv4' || addr.internal) continue;
        const ip = addr.address;
        const parts = ip.split('.').map(Number);
        if (parts.length !== 4) continue;
        const [a, b] = parts;
        // Strictly exclude APIPA / link-local (169.254.x.x), 0.0.0.0 and multicast/reserved (blocked by Emet)
        if (a === 0 || (a === 169 && b === 254) || a >= 224) continue;

        let score = 50;
        if (a === 192 && b === 168) score += 40;
        else if (a === 10) score += 35;
        else if (a === 172 && b >= 16 && b <= 31) score += 30;

        if (isWifiOrEth) score += 20;
        if (isVirtual) score -= 40;

        if (preferredSubnet && ip.startsWith(preferredSubnet)) {
          score += 100;
        }
        if (!ranked.some((r) => r.ip === ip)) {
          ranked.push({ ip, score });
        }
      }
    }
    ranked.sort((a, b) => b.score - a.score);
    return ranked.map((r) => r.ip);
  };

  const getLanUrls = (port, protocol = 'http', preferredSubnet = null) =>
    getLanIpv4Addresses(preferredSubnet).map((ip) => `${protocol}://${ip}:${port}`);

  serverApp.get('/api/remote/info', (req, res) => {
    if (isOperatorCaller(req)) {
      res.json({
        pin: remotePin,
        port: boundPort,
        lanUrls: getLanUrls(boundPort, 'http'),
        httpsPort: boundHttpsPort,
        httpsLanUrls: boundHttpsPort ? getLanUrls(boundHttpsPort, 'https') : [],
        connectedRemotes: remoteStreams.size,
        connectedStageScreens: stageStreams.size,
      });
      return;
    }
    const suppliedPin = String((req.query && req.query.pin) || req.headers['x-lumina-pin'] || '');
    if (suppliedPin) {
      const check = verifyRemotePin(req, suppliedPin);
      if (check.rateLimited) {
        res.status(429).json({ error: 'Muitas tentativas de PIN. Aguarde alguns minutos.' });
        return;
      }
      if (check.ok) {
        res.json({
          port: boundPort,
          lanUrls: getLanUrls(boundPort, 'http'),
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

  serverApp.post('/api/remote/pin/rotate', (req, res) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Apenas o operador pode gerar um novo PIN.' });
      return;
    }
    remotePin = String(crypto.randomInt(1000, 10000));
    const disconnected = new Set([...remoteStreams, ...advancedRemoteStreams]);
    for (const client of disconnected) {
      sendSse(client, 'auth_error', { reason: 'pin_rotated' });
      try {
        client.end();
      } catch {
        // ignore
      }
    }
    remoteStreams.clear();
    advancedRemoteStreams.clear();
    broadcastPresence();
    res.json({ pin: remotePin });
  });

  serverApp.get('/api/remote/events', (req, res) => {
    const role = String(req.query.role || 'remote');
    const pin = String(req.query.pin || '');

    if (role === 'operator' && !isOperatorCaller(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    if (role !== 'operator') {
      const check = verifyRemotePin(req, pin);
      if (!check.ok) {
        sendSse(res, 'auth_error', { reason: check.rateLimited ? 'rate_limited' : 'invalid_pin' });
        res.end();
        return;
      }
    }

    const mode = String(req.query.mode || 'control');
    if (role === 'operator') {
      if (operatorStreams.size >= MAX_OPERATOR_STREAMS) {
        sendSse(res, 'auth_error', { reason: 'too_many_connections' });
        res.end();
        return;
      }
    } else if (remoteStreams.size >= MAX_REMOTE_STREAMS) {
      sendSse(res, 'auth_error', { reason: 'too_many_connections' });
      res.end();
      return;
    }
    const pool = role === 'operator' ? operatorStreams : remoteStreams;
    pool.add(res);
    if (role !== 'operator' && mode === 'advanced') {
      advancedRemoteStreams.add(res);
    }

    if (role !== 'operator') {
      sendSse(res, 'snapshot', latestRemoteSnapshot);
      if (mode === 'advanced') {
        sendSse(res, 'workspace_sync', { slices: latestWorkspaceSlices });
      }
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
      advancedRemoteStreams.delete(res);
      if (role !== 'operator') broadcastPresence();
    });
  });

  serverApp.post('/api/remote/state', (req, res) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    latestRemoteSnapshot = req.body || null;
    let removedRemote = false;
    for (const client of Array.from(remoteStreams)) {
      if (!sendSse(client, 'snapshot', latestRemoteSnapshot)) {
        remoteStreams.delete(client);
        advancedRemoteStreams.delete(client);
        removedRemote = true;
      }
    }
    if (removedRemote) broadcastPresence();
    res.json({ ok: true, connectedRemotes: remoteStreams.size });
  });

  serverApp.post('/api/remote/workspace', express.json({ limit: '10mb' }), (req, res) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    const body = req.body || {};
    const slice = String(body.slice || '');
    if (!WORKSPACE_SLICES.has(slice)) {
      res.status(400).json({ error: 'Fatia de estado inválida.' });
      return;
    }
    const prevVersion = latestWorkspaceSlices[slice] ? latestWorkspaceSlices[slice].version : 0;
    const nextVersion = typeof body.version === 'number' && Number.isFinite(body.version)
      ? Math.max(prevVersion + 1, Math.round(body.version))
      : prevVersion + 1;
    const entry = { data: body.data !== undefined ? body.data : null, version: nextVersion, updatedAt: Date.now() };
    latestWorkspaceSlices[slice] = entry;
    for (const client of advancedRemoteStreams) {
      sendSse(client, 'workspace_delta', { slice, ...entry });
    }
    res.json({ ok: true, slice, version: nextVersion, advancedClients: advancedRemoteStreams.size });
  });

  serverApp.get('/api/remote/workspace', (req, res) => {
    const pin = String(req.query.pin || (req.headers && req.headers['x-lumina-pin']) || '');
    const check = verifyRemotePin(req, pin);
    if (!check.ok && !isOperatorCaller(req)) {
      res
        .status(check.rateLimited ? 429 : 401)
        .json({ error: check.rateLimited ? 'Muitas tentativas de PIN.' : 'PIN inválido.' });
      return;
    }
    const reqSlice = String(req.query.slice || '');
    if (reqSlice) {
      if (!WORKSPACE_SLICES.has(reqSlice)) {
        res.status(400).json({ error: 'Fatia inválida.' });
        return;
      }
      res.json({ slice: reqSlice, entry: latestWorkspaceSlices[reqSlice] || null });
      return;
    }
    res.json({ slices: latestWorkspaceSlices });
  });

  serverApp.get('/api/stage/events', (req, res) => {
    if (stageStreams.size >= MAX_STAGE_STREAMS) {
      res.status(503).json({ error: 'Limite de telas de palco simultâneas atingido.' });
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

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

  serverApp.post('/api/stage/state', (req, res) => {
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

  // Musician-driven global song transposition (strictly authorized, validated & rate-limited)
  const isAuthorizedStageCaller = (req) => {
    if (isOperatorCaller(req)) return true;
    const rawPin = String(req.headers['x-lumina-pin'] || req.query.pin || '').trim();
    if (rawPin && verifyRemotePin(req, rawPin).ok) return true;
    const secFetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
    if (secFetchSite === 'same-origin') return true;
    const origin = String(req.headers.origin || '');
    const host = String(req.headers.host || '');
    if (origin && host) {
      try {
        if (new URL(origin).host === host) return true;
      } catch {
        // ignore invalid origin
      }
    }
    const remoteAddr = String((req.socket && req.socket.remoteAddress) || '').replace(/^::ffff:/, '');
    return /^(10\.|192\.168\.|127\.|172\.(1[6-9]|2\d|3[01])\.)/.test(remoteAddr) || remoteAddr === '::1';
  };

  const stageTransposeRateMap = new Map();
  const SAFE_SONG_ID_RE = /^[A-Za-z0-9._:-]{1,120}$/;

  serverApp.post('/api/stage/transpose', (req, res) => {
    if (!isAuthorizedStageCaller(req)) {
      res.status(403).json({ error: 'Acesso não autorizado para alterar o tom.' });
      return;
    }
    const ipKey = String(req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : 'unknown')
      .replace(/^::ffff:/, '')
      .trim();
    const now = Date.now();
    const bucket = stageTransposeRateMap.get(ipKey);
    if (bucket && bucket.resetAt > now && bucket.count >= 90) {
      res.status(429).json({ error: 'Muitas alterações de tom em sequência. Aguarde um instante.' });
      return;
    }
    if (!bucket || bucket.resetAt <= now) {
      if (stageTransposeRateMap.size >= 200) {
        const oldest = stageTransposeRateMap.keys().next().value;
        if (oldest !== undefined) stageTransposeRateMap.delete(oldest);
      }
      stageTransposeRateMap.set(ipKey, { count: 1, resetAt: now + 60_000 });
    } else {
      bucket.count += 1;
    }

    const body = req.body || {};
    const songId = typeof body.songId === 'string' ? body.songId.trim() : '';
    const semitones = Number(body.semitones);
    const preferFlats = typeof body.preferFlats === 'boolean' ? body.preferFlats : undefined;

    if (
      !SAFE_SONG_ID_RE.test(songId) ||
      !Number.isInteger(semitones) ||
      semitones < -11 ||
      semitones > 11
    ) {
      res.status(400).json({ error: 'Parâmetros de transposição inválidos.' });
      return;
    }

    const payload = { songId, semitones, ...(preferFlats !== undefined ? { preferFlats } : {}) };
    for (const op of operatorStreams) {
      sendSse(op, 'stage_transpose', payload);
    }
    res.json({ ok: true, ...payload });
  });

  // Stage-driven auto-listen toggle (strictly validated & rate-limited)
  const stageAutoListenRateMap = new Map();

  serverApp.post('/api/stage/auto-listen', (req, res) => {
    if (!isAuthorizedStageCaller(req)) {
      res.status(403).json({ error: 'Acesso não autorizado para controlar a escuta automática.' });
      return;
    }
    const ipKey = String(req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : 'unknown')
      .replace(/^::ffff:/, '')
      .trim();
    const now = Date.now();
    const bucket = stageAutoListenRateMap.get(ipKey);
    if (bucket && bucket.resetAt > now && bucket.count >= 60) {
      res.status(429).json({ error: 'Muitos comandos de escuta em sequência. Aguarde um instante.' });
      return;
    }
    if (!bucket || bucket.resetAt <= now) {
      if (stageAutoListenRateMap.size >= 200) {
        const oldest = stageAutoListenRateMap.keys().next().value;
        if (oldest !== undefined) stageAutoListenRateMap.delete(oldest);
      }
      stageAutoListenRateMap.set(ipKey, { count: 1, resetAt: now + 60_000 });
    } else {
      bucket.count += 1;
    }

    const body = req.body || {};
    const enabled = typeof body.enabled === 'boolean' ? body.enabled : undefined;
    const toggle = typeof body.toggle === 'boolean' ? body.toggle : undefined;
    if (enabled === undefined && toggle === undefined) {
      res.status(400).json({ error: 'Parâmetros inválidos para escuta automática.' });
      return;
    }

    const payload = {
      ...(enabled !== undefined ? { enabled } : {}),
      ...(toggle !== undefined ? { toggle } : {}),
    };
    for (const op of operatorStreams) {
      sendSse(op, 'stage_auto_listen', payload);
    }
    res.json({ ok: true, ...payload });
  });

  // Stage-driven suggested-verse action (preview / project / dismiss)
  const stageVerseActionRateMap = new Map();

  serverApp.post('/api/stage/verse-action', (req, res) => {
    if (!isAuthorizedStageCaller(req)) {
      res.status(403).json({ error: 'Acesso não autorizado para acionar versículos.' });
      return;
    }
    const ipKey = String(req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : 'unknown')
      .replace(/^::ffff:/, '')
      .trim();
    const now = Date.now();
    const bucket = stageVerseActionRateMap.get(ipKey);
    if (bucket && bucket.resetAt > now && bucket.count >= 60) {
      res.status(429).json({ error: 'Muitas ações de versículo em sequência. Aguarde um instante.' });
      return;
    }
    if (!bucket || bucket.resetAt <= now) {
      if (stageVerseActionRateMap.size >= 200) {
        const oldest = stageVerseActionRateMap.keys().next().value;
        if (oldest !== undefined) stageVerseActionRateMap.delete(oldest);
      }
      stageVerseActionRateMap.set(ipKey, { count: 1, resetAt: now + 60_000 });
    } else {
      bucket.count += 1;
    }

    const body = req.body || {};
    const action = body.action;
    if (action !== 'preview' && action !== 'project' && action !== 'dismiss') {
      res.status(400).json({ error: 'Ação de versículo inválida.' });
      return;
    }

    let safeVerse;
    if (action !== 'dismiss') {
      const v = body.verse || {};
      const bookId = Number(v.bookId);
      const chapter = Number(v.chapter);
      const startVerse = Number(v.startVerse);
      const endVerse = v.endVerse !== undefined ? Number(v.endVerse) : undefined;
      if (
        !Number.isInteger(bookId) ||
        bookId < 1 ||
        bookId > 66 ||
        !Number.isInteger(chapter) ||
        chapter < 1 ||
        chapter > 150 ||
        !Number.isInteger(startVerse) ||
        startVerse < 1 ||
        startVerse > 200
      ) {
        res.status(400).json({ error: 'Referência bíblica inválida.' });
        return;
      }
      const allowedTrans = new Set(['NVI', 'NVT', 'ARA', 'ARC', 'ACF', 'KJA', 'NAA', 'NTLH', 'KJF', 'AA']);
      const tr = typeof v.translation === 'string' && allowedTrans.has(v.translation) ? v.translation : 'NVI';
      const srcTr =
        typeof v.sourceTranslation === 'string' && allowedTrans.has(v.sourceTranslation)
          ? v.sourceTranslation
          : undefined;
      safeVerse = {
        ...(typeof v.id === 'string' && v.id.length <= 80 ? { id: v.id } : {}),
        bookId,
        chapter,
        startVerse,
        ...(endVerse && Number.isInteger(endVerse) && endVerse >= startVerse && endVerse <= 200
          ? { endVerse }
          : {}),
        translation: tr,
        ...(srcTr ? { sourceTranslation: srcTr } : {}),
        ...(typeof v.text === 'string' && v.text.length <= 2400 ? { text: v.text } : {}),
      };
    } else if (body.verse && typeof body.verse.id === 'string' && body.verse.id.length <= 80) {
      safeVerse = {
        id: body.verse.id,
        bookId: 1,
        chapter: 1,
        startVerse: 1,
        translation: 'NVI',
      };
    }

    const payload = { action, ...(safeVerse ? { verse: safeVerse } : {}) };
    for (const op of operatorStreams) {
      sendSse(op, 'stage_verse_action', payload);
    }
    res.json({ ok: true, ...payload });
  });

  serverApp.post('/api/remote/command', (req, res) => {
    const body = req.body || {};
    const check = verifyRemotePin(req, String(body.pin || ''));
    if (!check.ok) {
      res
        .status(check.rateLimited ? 429 : 401)
        .json({ error: check.rateLimited ? 'Muitas tentativas de PIN. Aguarde alguns minutos.' : 'PIN inválido.' });
      return;
    }
    const command = body.command;
    const allowed = new Set([
      'NEXT',
      'PREV',
      'JUMP',
      'TOGGLE_BLACKOUT',
      'TOGGLE_CLEAR',
      'TOGGLE_LOGO',
      'CLEAR_LIVE',
      'SET_AUTO_LISTEN',
      'TOGGLE_AUTO_LISTEN',
      'OPEN_SUGGESTED_VERSE',
      'PROJECT_SUGGESTED_VERSE',
      'DISMISS_SUGGESTED_VERSE',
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
      'DMX_SET_CHASE_TRANSITION',
      'DMX_TOGGLE_CHASE_PAUSE',
      'DMX_SET_AUTO_CYCLE',
      'DMX_AUTO_CYCLE_STEP',
      'DMX_SET_SCOPE_COLOR',
      'DMX_SAVE_SCENE',
      'DMX_UPDATE_SCENE',
      'DMX_DUPLICATE_SCENE',
      'DMX_REORDER_SCENE',
      'DMX_FLASH_HOLD',
      'DMX_FLASH_RELEASE',
      'DMX_SAVE_FLASH_BUTTONS',
      'DMX_DELETE_SCENE',
      'DMX_TOGGLE_CHASE',
      'DMX_SAVE_CHASE',
      'DMX_DELETE_CHASE',
      'DMX_SET_AUTOMATION',
      'DMX_UPDATE_CONFIG',
      'ESCALAS_TOGGLE_ASSIGNMENT',
      'UPSERT_TEAM_MEMBER',
      'DELETE_TEAM_MEMBER',
      'UPSERT_SCHEDULE_ROSTER',
      'DELETE_SCHEDULE_ROSTER',
      'UPSERT_SONG',
      'DELETE_SONG',
      'UPSERT_SERVICE',
      'DELETE_SERVICE',
      'ADD_SERVICE_ITEM',
      'REMOVE_SERVICE_ITEM',
      'MOVE_SERVICE_ITEM',
      'UPSERT_OUTLINE',
      'DELETE_OUTLINE',
      'UPSERT_NOTICE',
      'DELETE_NOTICE',
      'DELETE_MEDIA',
      'UPDATE_PIX_CONFIG',
      'UPDATE_INSTAGRAM_CONFIG',
      'UPSERT_CUSTOM_THEME',
      'DELETE_CUSTOM_THEME',
      'STUDIO_UPSERT_ART',
      'STUDIO_DELETE_ART',
      'STUDIO_PUBLISH_ART',
      'STUDIO_UNPUBLISH_ART',
      'STUDIO_UPSERT_PLAYLIST',
      'STUDIO_DELETE_PLAYLIST',
      'STUDIO_PROJECT_ART',
      'STUDIO_SET_ART_916',
      'STUDIO_TOGGLE_LOOP',
      'STUDIO_UPDATE_BRAND_KIT',
      'UPDATE_FULL_SETTINGS',
      'TOGGLE_BASIC_MODE',
    ]);
    if (!command || typeof command.action !== 'string' || !allowed.has(command.action)) {
      res.status(400).json({ error: 'Comando inválido.' });
      return;
    }
    for (const op of Array.from(operatorStreams)) {
      if (!sendSse(op, 'command', command)) {
        operatorStreams.delete(op);
      }
    }
    res.json({ ok: true });
  });

  // Live Camera Multi-Slot Relay inside packaged desktop app (PC Webcam + Celular 1 + Celular 2)
  const CAMERA_SLOT_IDS = ['remote-1', 'remote-2', 'local'];

  const normalizeCameraSlot = (raw, fallback = 'remote-1') => {
    if (raw === 'local') return 'local';
    if (raw === 'remote-2') return 'remote-2';
    if (raw === 'remote-1' || raw === 'remote') return 'remote-1';
    return fallback;
  };

  const defaultLabelForSlot = (slot) => {
    if (slot === 'local') return 'Câmera do PC';
    if (slot === 'remote-2') return 'Celular 2 (Wi-Fi)';
    return 'Celular 1 (Wi-Fi)';
  };

  const makeSlotState = (slot) => ({
    latestFrame: null,
    streamClients: new Set(),
    meta: {
      active: false,
      source: slot,
      label: '',
      hasAudio: false,
      updatedAt: 0,
      frameSeq: 0,
    },
    rtcBroadcaster: null,
    rtcToBroadcaster: [],
    rtcToViewer: new Map(),
  });

  const cameraSlots = {
    'remote-1': makeSlotState('remote-1'),
    'remote-2': makeSlotState('remote-2'),
    local: makeSlotState('local'),
  };
  const legacyCameraStreamClients = new Set();

  const clearSlotRtc = (slotState) => {
    slotState.rtcBroadcaster = null;
    slotState.rtcToBroadcaster = [];
    slotState.rtcToViewer.clear();
  };

  const getActiveRtcBroadcasterForSlot = (slot) => {
    const slotState = cameraSlots[slot];
    if (slotState.rtcBroadcaster && Date.now() - slotState.rtcBroadcaster.updatedAt > 12000) {
      clearSlotRtc(slotState);
    }
    return slotState.rtcBroadcaster;
  };

  const findSlotBySessionId = (sessionId) => {
    if (!sessionId) return null;
    for (const id of CAMERA_SLOT_IDS) {
      const b = getActiveRtcBroadcasterForSlot(id);
      if (b && b.sessionId === sessionId) return id;
    }
    return null;
  };

  const refreshSlotStaleness = (slot) => {
    const slotState = cameraSlots[slot];
    const rtc = getActiveRtcBroadcasterForSlot(slot);
    if (slotState.meta.active && !rtc && Date.now() - slotState.meta.updatedAt > 6000) {
      slotState.meta.active = false;
      slotState.meta.hasAudio = false;
      slotState.latestFrame = null;
      return true;
    }
    return false;
  };

  const pickPrimaryActiveSlot = () => {
    for (const id of CAMERA_SLOT_IDS) {
      refreshSlotStaleness(id);
      if (cameraSlots[id].meta.active) return id;
    }
    return null;
  };

  const getCameraStatusPayload = () => {
    for (const id of CAMERA_SLOT_IDS) {
      refreshSlotStaleness(id);
    }
    const primaryId = pickPrimaryActiveSlot();
    const primaryMeta = primaryId ? cameraSlots[primaryId].meta : cameraSlots['remote-1'].meta;
    const legacySource = primaryMeta.source === 'local' ? 'local' : 'remote';
    return {
      active: primaryId !== null,
      source: legacySource,
      label: primaryId ? primaryMeta.label : '',
      hasAudio: primaryId ? Boolean(primaryMeta.hasAudio) : false,
      updatedAt: primaryId ? primaryMeta.updatedAt : 0,
      frameSeq: primaryId ? primaryMeta.frameSeq : 0,
      slots: {
        'remote-1': { ...cameraSlots['remote-1'].meta },
        'remote-2': { ...cameraSlots['remote-2'].meta },
        local: { ...cameraSlots.local.meta },
      },
    };
  };

  const broadcastCameraStatus = () => {
    const payload = getCameraStatusPayload();
    for (const op of operatorStreams) {
      sendSse(op, 'camera_status', payload);
    }
  };

  const cameraStaleTimer = setInterval(() => {
    let changed = false;
    for (const id of CAMERA_SLOT_IDS) {
      if (refreshSlotStaleness(id)) changed = true;
    }
    if (changed) {
      broadcastCameraStatus();
    }
  }, 3000);
  if (typeof cameraStaleTimer.unref === 'function') cameraStaleTimer.unref();

  const MJPEG_CRLF = Buffer.from('\r\n');

  const writeMjpegFrame = (client, frame) => {
    const header = Buffer.from(
      `--lumina-frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${frame.length}\r\n\r\n`
    );
    client.write(Buffer.concat([header, frame, MJPEG_CRLF]));
  };

  const fanoutMjpegFrame = (clients, frame) => {
    for (const client of clients) {
      try {
        if (client.writableEnded || client.destroyed) {
          clients.delete(client);
          continue;
        }
        if (client.writableLength > 0) {
          continue;
        }
        writeMjpegFrame(client, frame);
      } catch {
        clients.delete(client);
      }
    }
  };

  serverApp.post(
    '/api/camera/frame',
    express.raw({
      type: ['image/jpeg', 'image/webp', 'application/octet-stream'],
      limit: '2mb',
    }),
    (req, res) => {
      const slot = normalizeCameraSlot(req.query.slot || req.query.source, 'remote-1');
      if (slot === 'local') {
        if (!isOperatorCaller(req)) {
          res.status(403).json({ error: 'Apenas o operador pode enviar câmera local.' });
          return;
        }
      } else {
        const check = verifyRemotePin(req, String(req.query.pin || ''));
        if (!check.ok) {
          res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
          return;
        }
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Frame inválido.' });
        return;
      }

      const slotState = cameraSlots[slot];
      const label = String(req.query.label || defaultLabelForSlot(slot)).slice(0, 64);
      const changedMeta = !slotState.meta.active || slotState.meta.label !== label;

      slotState.latestFrame = req.body;
      slotState.meta = {
        active: true,
        source: slot,
        label,
        hasAudio: Boolean(slotState.meta.hasAudio),
        updatedAt: Date.now(),
        frameSeq: slotState.meta.frameSeq + 1,
      };

      fanoutMjpegFrame(slotState.streamClients, req.body);
      if (pickPrimaryActiveSlot() === slot) {
        fanoutMjpegFrame(legacyCameraStreamClients, req.body);
      }

      if (changedMeta) {
        broadcastCameraStatus();
      }

      const legacyListeners = pickPrimaryActiveSlot() === slot ? legacyCameraStreamClients.size : 0;
      res.json({ ok: true, slot, mjpegListeners: slotState.streamClients.size + legacyListeners });
    }
  );

  serverApp.post('/api/camera/stop', (req, res) => {
    const rawSource = req.query.slot || req.query.source;
    const explicitSlot =
      rawSource === 'local' || rawSource === 'remote' || rawSource === 'remote-1' || rawSource === 'remote-2'
        ? normalizeCameraSlot(rawSource)
        : null;

    if (explicitSlot === 'remote-1' || explicitSlot === 'remote-2') {
      const check = verifyRemotePin(req, String(req.query.pin || ''));
      if (!check.ok) {
        res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
        return;
      }
    } else if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Apenas o operador pode encerrar a câmera local.' });
      return;
    }

    const targets = explicitSlot ? [explicitSlot] : CAMERA_SLOT_IDS;
    let changed = false;
    for (const id of targets) {
      const slotState = cameraSlots[id];
      if (slotState.meta.active || slotState.latestFrame || slotState.rtcBroadcaster) {
        slotState.meta.active = false;
        slotState.meta.hasAudio = false;
        slotState.latestFrame = null;
        clearSlotRtc(slotState);
        changed = true;
      }
    }
    if (changed) {
      broadcastCameraStatus();
    }
    res.json({ ok: true });
  });

  const isAuthorizedCameraOrOperator = (req, explicitPin) => {
    if (isOperatorCaller(req)) return { ok: true, rateLimited: false };
    const candidatePin = String(
      explicitPin !== undefined ? explicitPin : (req.query.pin || req.headers['x-lumina-pin'] || '')
    ).trim();
    if (candidatePin) {
      return verifyRemotePin(req, candidatePin);
    }
    return { ok: false, rateLimited: false };
  };

  serverApp.get('/api/camera/status', (req, res) => {
    const auth = isAuthorizedCameraOrOperator(req);
    if (!auth.ok) {
      res.status(auth.rateLimited ? 429 : 401).json({ error: 'Acesso à câmera requer operador ou PIN válido.' });
      return;
    }
    res.json(getCameraStatusPayload());
  });

  serverApp.get('/api/camera/latest.jpg', (req, res) => {
    const auth = isAuthorizedCameraOrOperator(req);
    if (!auth.ok) {
      res.status(auth.rateLimited ? 429 : 401).json({ error: 'Acesso à câmera requer operador ou PIN válido.' });
      return;
    }
    const rawSlot = req.query.slot || req.query.source;
    const targetSlot = rawSlot ? normalizeCameraSlot(rawSlot) : pickPrimaryActiveSlot();
    if (!targetSlot) {
      res.status(404).end();
      return;
    }
    refreshSlotStaleness(targetSlot);
    const slotState = cameraSlots[targetSlot];
    if (!slotState.latestFrame || !slotState.meta.active) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.send(slotState.latestFrame);
  });

  serverApp.get('/api/camera/stream', (req, res) => {
    const auth = isAuthorizedCameraOrOperator(req);
    if (!auth.ok) {
      res.status(auth.rateLimited ? 429 : 401).json({ error: 'Acesso à câmera requer operador ou PIN válido.' });
      return;
    }
    const rawSlot = req.query.slot || req.query.source;
    const targetPool = rawSlot
      ? cameraSlots[normalizeCameraSlot(rawSlot)].streamClients
      : legacyCameraStreamClients;
    if (targetPool.size >= MAX_MJPEG_CLIENTS) {
      res.status(503).json({ error: 'Limite de visualizações simultâneas de câmera atingido.' });
      return;
    }
    if (req.socket && typeof req.socket.setNoDelay === 'function') req.socket.setNoDelay(true);
    if (res.socket && typeof res.socket.setNoDelay === 'function') res.socket.setNoDelay(true);
    res.setHeader('Content-Type', 'multipart/x-mixed-replace; boundary=lumina-frame');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

    const detach = () => {
      targetPool.delete(res);
    };

    if (rawSlot) {
      const slot = normalizeCameraSlot(rawSlot);
      const slotState = cameraSlots[slot];
      slotState.streamClients.add(res);
      refreshSlotStaleness(slot);
      if (slotState.latestFrame && slotState.meta.active) {
        try {
          writeMjpegFrame(res, slotState.latestFrame);
        } catch {
          detach();
          return;
        }
      }
      req.on('close', detach);
      res.on('error', detach);
      return;
    }

    legacyCameraStreamClients.add(res);
    const primaryId = pickPrimaryActiveSlot();
    if (primaryId && cameraSlots[primaryId].latestFrame) {
      try {
        writeMjpegFrame(res, cameraSlots[primaryId].latestFrame);
      } catch {
        detach();
        return;
      }
    }
    req.on('close', detach);
    res.on('error', detach);
  });

  serverApp.post('/api/camera/rtc/broadcaster', (req, res) => {
    const body = req.body || {};
    const slot = normalizeCameraSlot(body.slot || body.source, 'remote-1');
    if (slot === 'local') {
      if (!isOperatorCaller(req)) {
        res.status(403).json({ error: 'Apenas o operador pode transmitir câmera local.' });
        return;
      }
    } else {
      const check = verifyRemotePin(req, String(body.pin || ''));
      if (!check.ok) {
        res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
        return;
      }
    }
    const sessionId = String(body.sessionId || '').slice(0, 64);
    if (!sessionId) {
      res.status(400).json({ error: 'sessionId obrigatório.' });
      return;
    }
    const label = String(body.label || defaultLabelForSlot(slot)).slice(0, 64);
    const hasAudio = Boolean(body.hasAudio);
    const slotState = cameraSlots[slot];

    if (!slotState.rtcBroadcaster || slotState.rtcBroadcaster.sessionId !== sessionId) {
      slotState.rtcToBroadcaster = [];
      slotState.rtcToViewer.clear();
    }
    slotState.rtcBroadcaster = { sessionId, source: slot, label, hasAudio, updatedAt: Date.now() };

    const changedMeta =
      !slotState.meta.active ||
      slotState.meta.label !== label ||
      slotState.meta.hasAudio !== hasAudio;
    slotState.meta = {
      active: true,
      source: slot,
      label,
      hasAudio,
      updatedAt: Date.now(),
      frameSeq: slotState.meta.frameSeq + 1,
    };
    if (changedMeta) {
      broadcastCameraStatus();
    }

    const legacyListeners = pickPrimaryActiveSlot() === slot ? legacyCameraStreamClients.size : 0;
    res.json({ ok: true, slot, mjpegListeners: slotState.streamClients.size + legacyListeners });
  });

  serverApp.post('/api/camera/rtc/stop', (req, res) => {
    const body = req.body || {};
    const sessionId = String(body.sessionId || '');
    const rawSlot = body.slot || body.source;
    const matchedBySession = findSlotBySessionId(sessionId);
    const explicitSlot =
      rawSlot === 'local' || rawSlot === 'remote' || rawSlot === 'remote-1' || rawSlot === 'remote-2'
        ? normalizeCameraSlot(rawSlot)
        : matchedBySession;

    const pinOk = body.pin ? safeEqualSecret(String(body.pin), remotePin) : false;
    const matchesActive = Boolean(matchedBySession);
    if (!isOperatorCaller(req) && !pinOk && !matchesActive) {
      res.status(403).json({ error: 'Não autorizado.' });
      return;
    }

    const targets = explicitSlot ? [explicitSlot] : CAMERA_SLOT_IDS;
    let changed = false;
    for (const id of targets) {
      const slotState = cameraSlots[id];
      if (!sessionId || (slotState.rtcBroadcaster && slotState.rtcBroadcaster.sessionId === sessionId)) {
        if (slotState.rtcBroadcaster) {
          clearSlotRtc(slotState);
          changed = true;
        }
        if (slotState.meta.active && !slotState.latestFrame) {
          slotState.meta.active = false;
          slotState.meta.hasAudio = false;
          changed = true;
        }
      }
    }
    if (changed) {
      broadcastCameraStatus();
    }
    res.json({ ok: true });
  });

  serverApp.post('/api/camera/rtc/viewer-join', (req, res) => {
    const body = req.body || {};
    const viewerId = String(body.viewerId || '').slice(0, 64);
    if (!viewerId) {
      res.status(400).json({ error: 'viewerId obrigatório.' });
      return;
    }
    const rawSlot = body.slot || body.source;
    const targetSlot = rawSlot ? normalizeCameraSlot(rawSlot) : (pickPrimaryActiveSlot() || 'remote-1');
    const active = getActiveRtcBroadcasterForSlot(targetSlot);
    if (!active) {
      res.json({ ok: true, broadcaster: null });
      return;
    }
    const slotState = cameraSlots[targetSlot];
    if (slotState.rtcToViewer.size >= 64 && !slotState.rtcToViewer.has(viewerId)) {
      const oldest = slotState.rtcToViewer.keys().next().value;
      if (oldest !== undefined) slotState.rtcToViewer.delete(oldest);
    }
    slotState.rtcToViewer.set(viewerId, []);
    slotState.rtcToBroadcaster.push({ from: viewerId, type: 'viewer_join', payload: null });
    if (slotState.rtcToBroadcaster.length > 200) slotState.rtcToBroadcaster.shift();
    res.json({
      ok: true,
      broadcaster: { sessionId: active.sessionId, source: active.source, label: active.label },
    });
  });

  serverApp.post('/api/camera/rtc/signal', (req, res) => {
    const body = req.body || {};
    const role = body.role === 'broadcaster' ? 'broadcaster' : 'viewer';
    const sessionId = String(body.sessionId || '').slice(0, 64);
    const viewerId = String(body.viewerId || '').slice(0, 64);
    const type = String(body.type || '').slice(0, 32);
    const payload = body.payload !== undefined ? body.payload : null;
    if (!viewerId || !type) {
      res.status(400).json({ error: 'Sinal inválido.' });
      return;
    }

    const rawSlot = body.slot || body.source;
    const slot = findSlotBySessionId(sessionId) || (rawSlot ? normalizeCameraSlot(rawSlot) : 'remote-1');
    const slotState = cameraSlots[slot];
    const active = getActiveRtcBroadcasterForSlot(slot);

    if (role === 'broadcaster') {
      if (!active || active.sessionId !== sessionId) {
        res.status(403).json({ error: 'Sessão de transmissão inválida.' });
        return;
      }
      if (slotState.rtcToViewer.size >= 64 && !slotState.rtcToViewer.has(viewerId)) {
        const oldest = slotState.rtcToViewer.keys().next().value;
        if (oldest !== undefined) slotState.rtcToViewer.delete(oldest);
      }
      const queue = slotState.rtcToViewer.get(viewerId) || [];
      queue.push({ sessionId, type, payload });
      if (queue.length > 120) queue.shift();
      slotState.rtcToViewer.set(viewerId, queue);
    } else if (active && (!sessionId || active.sessionId === sessionId)) {
      slotState.rtcToBroadcaster.push({ from: viewerId, type, payload });
      if (slotState.rtcToBroadcaster.length > 200) slotState.rtcToBroadcaster.shift();
    }
    res.json({ ok: true });
  });

  serverApp.get('/api/camera/rtc/poll', (req, res) => {
    const role = req.query.role === 'broadcaster' ? 'broadcaster' : 'viewer';
    const rawSlot = req.query.slot || req.query.source;

    if (role === 'broadcaster') {
      const sessionId = String(req.query.sessionId || '');
      const slot = findSlotBySessionId(sessionId) || (rawSlot ? normalizeCameraSlot(rawSlot) : 'remote-1');
      const slotState = cameraSlots[slot];
      const active = getActiveRtcBroadcasterForSlot(slot);
      if (active && active.sessionId === sessionId) {
        active.updatedAt = Date.now();
        const wasActive = slotState.meta.active;
        const audioChanged = slotState.meta.hasAudio !== active.hasAudio;
        slotState.meta.active = true;
        slotState.meta.source = active.source;
        slotState.meta.label = active.label;
        slotState.meta.hasAudio = active.hasAudio;
        slotState.meta.updatedAt = Date.now();
        if (!wasActive || audioChanged) broadcastCameraStatus();

        const messages = slotState.rtcToBroadcaster;
        slotState.rtcToBroadcaster = [];
        const legacyListeners = pickPrimaryActiveSlot() === slot ? legacyCameraStreamClients.size : 0;
        res.json({ messages, mjpegListeners: slotState.streamClients.size + legacyListeners });
        return;
      }
      res.json({ messages: [], mjpegListeners: 0 });
      return;
    }

    const targetSlot = rawSlot ? normalizeCameraSlot(rawSlot) : (pickPrimaryActiveSlot() || 'remote-1');
    const slotState = cameraSlots[targetSlot];
    const active = getActiveRtcBroadcasterForSlot(targetSlot);
    const viewerId = String(req.query.viewerId || '');
    const messages = slotState.rtcToViewer.get(viewerId) || [];
    if (messages.length > 0) {
      slotState.rtcToViewer.set(viewerId, []);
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
  let igPreviewBroadcaster = null;
  let igPreviewToBroadcaster = [];
  const igPreviewToViewer = new Map();
  const igPreviewViewerSeen = new Map();
  let latestIgPreviewFrame = null;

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

  serverApp.post(
    '/api/ig-preview/frame',
    express.raw({
      type: ['image/jpeg', 'image/webp', 'application/octet-stream'],
      limit: '512kb',
    }),
    (req, res) => {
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

  serverApp.get('/api/ig-preview/latest.jpg', (req, res) => {
    const check = verifyRemotePin(req, String(req.query.pin || ''));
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

  serverApp.post('/api/ig-preview/rtc/broadcaster', (req, res) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Apenas o operador pode transmitir prévia.' });
      return;
    }
    const body = req.body || {};
    const sessionId = String(body.sessionId || '').slice(0, 64);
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
      label: String(body.label || 'Prévia Live IG').slice(0, 64),
      updatedAt: Date.now(),
    };
    res.json({ ok: true, mjpegListeners: 0, activeViewers: countActiveIgPreviewViewers() });
  });

  serverApp.post('/api/ig-preview/rtc/stop', (req, res) => {
    if (!isOperatorCaller(req)) {
      res.status(403).json({ error: 'Apenas o operador pode encerrar prévia.' });
      return;
    }
    const body = req.body || {};
    const sessionId = String(body.sessionId || '');
    if (!sessionId || (igPreviewBroadcaster && igPreviewBroadcaster.sessionId === sessionId)) {
      igPreviewBroadcaster = null;
      igPreviewToBroadcaster = [];
      igPreviewToViewer.clear();
    }
    res.json({ ok: true });
  });

  serverApp.post('/api/ig-preview/rtc/viewer-join', (req, res) => {
    const body = req.body || {};
    const check = verifyRemotePin(req, String(body.pin || ''));
    if (!check.ok) {
      res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
      return;
    }
    const viewerId = String(body.viewerId || '').slice(0, 64);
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

  serverApp.post('/api/ig-preview/rtc/signal', (req, res) => {
    const body = req.body || {};
    const role = body.role === 'broadcaster' ? 'broadcaster' : 'viewer';
    if (role === 'broadcaster') {
      if (!isOperatorCaller(req)) {
        res.status(403).json({ error: 'Apenas o operador pode sinalizar prévia.' });
        return;
      }
    } else {
      const check = verifyRemotePin(req, String(body.pin || ''));
      if (!check.ok) {
        res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
        return;
      }
    }
    const sessionId = String(body.sessionId || '').slice(0, 64);
    const viewerId = String(body.viewerId || '').slice(0, 64);
    const type = String(body.type || '').slice(0, 32);
    const payload = body.payload !== undefined ? body.payload : null;
    if (!viewerId || !type) {
      res.status(400).json({ error: 'Sinal inválido.' });
      return;
    }

    if (role === 'broadcaster') {
      const queue = igPreviewToViewer.get(viewerId) || [];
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

  serverApp.get('/api/ig-preview/rtc/poll', (req, res) => {
    const role = req.query.role === 'broadcaster' ? 'broadcaster' : 'viewer';
    const active = getActiveIgPreviewBroadcaster();

    if (role === 'broadcaster') {
      const sessionId = String(req.query.sessionId || '');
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

    const check = verifyRemotePin(req, String(req.query.pin || ''));
    if (!check.ok) {
      res.status(check.rateLimited ? 429 : 401).json({ error: 'PIN inválido.' });
      return;
    }
    const viewerId = String(req.query.viewerId || '');
    if (viewerId) {
      igPreviewViewerSeen.set(viewerId, Date.now());
    }
    const messages = igPreviewToViewer.get(viewerId) || [];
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

  // Emet App LAN Bridge inside packaged Windows .exe (Auto-Discovery + Mandatory Operator Authorization)
  const EMET_DISCOVERY_UDP_PORT = 37920;
  const emetPairRequests = new Map();
  const emetAuthorizedClients = new Map();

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

  const extractClientIp = (req) => {
    const raw = String((req.socket && req.socket.remoteAddress) || '');
    return raw.replace(/^::ffff:/, '').trim() || 'Rede Local';
  };

  const extractEmetToken = (req) => {
    const auth = String(req.headers.authorization || '').trim();
    if (auth.toLowerCase().startsWith('bearer ')) {
      return auth.slice(7).trim();
    }
    const headerTok = String(req.headers['x-emet-token'] || '').trim();
    if (headerTok) return headerTok;
    if (req.body && typeof req.body === 'object' && req.body.token) {
      return String(req.body.token).trim();
    }
    return '';
  };

  const getAuthorizedEmetClient = (req) => {
    const token = extractEmetToken(req);
    if (!token) return null;
    const client = emetAuthorizedClients.get(token);
    if (!client) return null;
    client.lastSeenAt = Date.now();
    return client;
  };

  const requireAuthorizedEmet = (req, res) => {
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

  const isOperatorAuthorized = (req) =>
    safeEqualSecret(String(req.headers['x-operator-key'] || ''), emetOperatorSecret);

  serverApp.get('/api/emet/clients', (req, res) => {
    if (!isOperatorAuthorized(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    res.json(buildEmetAuthSnapshot());
  });

  serverApp.post('/api/emet/authorize', (req, res) => {
    if (!isOperatorAuthorized(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    const body = req.body || {};
    const record = emetPairRequests.get(String(body.requestId || ''));
    if (!record) {
      res.status(404).json({ error: 'Solicitação de conexão não encontrada.' });
      return;
    }
    record.updatedAt = Date.now();
    if (body.approved) {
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

  serverApp.post('/api/emet/revoke', (req, res) => {
    if (!isOperatorAuthorized(req)) {
      res.status(403).json({ error: 'Acesso restrito ao operador do Lumina.' });
      return;
    }
    const body = req.body || {};
    const target = String(body.clientId || '');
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

  const emetCors = (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Emet-Token, X-Lumina-Pin, Accept, Origin, X-Requested-With, Cache-Control, Range'
    );
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };

  serverApp.use('/api/emet', emetCors);
  serverApp.use('/emet', emetCors);
  serverApp.use('/api/discover', emetCors);

  const buildDiscoveryPayload = (client) => ({
    ok: true,
    app: 'Lumina Worship',
    name: 'Lumina Worship',
    service: 'emet-bridge',
    protocol: 'emet-bridge-v1',
    pairingRequired: true,
    authorized: Boolean(client),
    port: boundPort,
    discoveryUdpPort: EMET_DISCOVERY_UDP_PORT,
    lanUrls: getLanUrls(boundPort),
    operatorConnected: operatorStreams.size > 0,
    translations: Array.from(SUPPORTED_BIBLE_TRANSLATIONS),
    liveSnapshot: client ? latestRemoteSnapshot : null,
  });

  serverApp.get(
    ['/api/emet/discover', '/emet/discover', '/api/discover', '/api/emet'],
    (req, res) => {
      res.json(buildDiscoveryPayload(getAuthorizedEmetClient(req)));
    }
  );

  serverApp.get(['/api/emet/status', '/emet/status'], (req, res) => {
    res.json(buildDiscoveryPayload(getAuthorizedEmetClient(req)));
  });

  const emetPairRateMap = new Map();
  const EMET_PAIR_WINDOW_MS = 5 * 60 * 1000;
  const EMET_PAIR_MAX_REQUESTS = 10;

  serverApp.post('/api/emet/pair', (req, res) => {
    const ip = extractClientIp(req);
    const now = Date.now();
    const bucket = emetPairRateMap.get(ip);
    if (bucket && bucket.resetAt > now && bucket.count >= EMET_PAIR_MAX_REQUESTS) {
      res.status(429).json({ error: 'Muitas solicitações de pareamento. Aguarde alguns minutos.' });
      return;
    }
    if (!bucket || bucket.resetAt <= now) {
      if (emetPairRateMap.size >= 200) {
        const oldest = emetPairRateMap.keys().next().value;
        if (oldest !== undefined) emetPairRateMap.delete(oldest);
      }
      emetPairRateMap.set(ip, { count: 1, resetAt: now + EMET_PAIR_WINDOW_MS });
    } else {
      bucket.count += 1;
    }
    const body = req.body || {};
    const clientId =
      String(body.clientId || '').trim().slice(0, 80) ||
      `emet-${crypto.createHash('sha1').update(ip).digest('hex').slice(0, 10)}`;
    const deviceName = String(body.deviceName || '').trim().slice(0, 60) || `Emet (${ip})`;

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
    const record = {
      requestId,
      clientId,
      deviceName,
      ip,
      status: 'pending',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    emetPairRequests.set(requestId, record);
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

  serverApp.get('/api/emet/pair/:requestId', (req, res) => {
    const requestId = String(req.params.requestId || '');
    const record = emetPairRequests.get(requestId);
    if (!record) {
      res.status(404).json({ ok: false, status: 'expired', error: 'Solicitação não encontrada.' });
      return;
    }
    if (record.status === 'approved') {
      const callerIp = extractClientIp(req);
      if (record.ip && callerIp && record.ip !== callerIp) {
        res.status(403).json({
          ok: false,
          status: 'forbidden',
          error: 'A solicitação de pareamento pertence a outro dispositivo.',
        });
        return;
      }
      if (record.token) {
        const deliveredToken = record.token;
        record.token = undefined;
        record.updatedAt = Date.now();
        res.json({
          ok: true,
          status: 'approved',
          requestId: record.requestId,
          clientId: record.clientId,
          deviceName: record.deviceName,
          token: deliveredToken,
        });
        return;
      }
      res.json({
        ok: true,
        status: 'approved',
        requestId: record.requestId,
        clientId: record.clientId,
        deviceName: record.deviceName,
        alreadyDelivered: true,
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

  serverApp.post('/api/emet/outline', (req, res) => {
    if (!requireAuthorizedEmet(req, res)) return;
    const body = req.body || {};
    const title = String(body.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Campo "title" obrigatório para enviar esboço.' });
      return;
    }
    for (const op of operatorStreams) {
      sendSse(op, 'emet_outline', body);
    }
    res.json({ ok: true, delivered: operatorStreams.size > 0 });
  });

  serverApp.post('/api/emet/project-verse', (req, res) => {
    if (!requireAuthorizedEmet(req, res)) return;
    const body = req.body || {};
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

  serverApp.post('/api/emet/project-slide', (req, res) => {
    if (!requireAuthorizedEmet(req, res)) return;
    const body = req.body || {};
    const headline = String(body.headline || '').trim();
    if (!headline) {
      res.status(400).json({ error: 'Campo "headline" obrigatório para projetar slide.' });
      return;
    }
    for (const op of operatorStreams) {
      sendSse(op, 'emet_slide', body);
    }
    res.json({ ok: true, delivered: operatorStreams.size > 0 });
  });

  serverApp.post('/api/emet/command', (req, res) => {
    if (!requireAuthorizedEmet(req, res)) return;
    const body = req.body || {};
    const rawAction = String(body.action || '').toUpperCase();
    const aliasMap = {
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

  registerBackupTransferRoutes(serverApp, {
    getPort: () => boundPort,
    getLanUrls,
    operatorStreams,
    sendSse,
  });

  registerRemoteMediaRoutes(serverApp, {
    getRemotePin: () => remotePin,
    operatorStreams,
    sendSse,
    verifyRemotePin,
  });

  try {
    const udpSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    udpSocket.on('error', () => {});
    udpSocket.on('listening', () => {
      try {
        udpSocket.setBroadcast(true);
      } catch {}
    });
    udpSocket.on('message', (msg, rinfo) => {
      const text = msg.toString('utf8').trim().toLowerCase();
      // Require an explicit discovery keyword to avoid amplifying arbitrary/empty LAN UDP packets
      const isDiscovery =
        text.length > 0 &&
        text.length <= 256 &&
        (text.includes('discover') ||
          text.includes('lumina') ||
          text.includes('emet') ||
          text.includes('worship') ||
          text.includes('bridge') ||
          text === 'ping');
      if (!isDiscovery) return;

      const reply = Buffer.from(
        JSON.stringify({
          ok: true,
          app: 'Lumina Worship',
          name: 'Lumina Worship',
          service: 'emet-bridge',
          protocol: 'emet-bridge-v1',
          pairingRequired: true,
          port: boundPort,
          lanUrls: getLanUrls(boundPort),
        })
      );
      udpSocket.send(reply, rinfo.port, rinfo.address, () => {});
    });
    udpSocket.bind(EMET_DISCOVERY_UDP_PORT, '0.0.0.0');
  } catch {
    // ignore UDP socket errors
  }

  const distDir = path.join(__dirname, '..', 'dist');
  const KILL_SW_SCRIPT = [
    "'use strict';",
    "self.addEventListener('install', () => { self.skipWaiting(); });",
    "self.addEventListener('activate', (event) => {",
    '  event.waitUntil((async () => {',
    '    try {',
    '      const keys = await caches.keys();',
    '      await Promise.all(keys.map((key) => caches.delete(key)));',
    '    } catch {}',
    '    try { await self.registration.unregister(); } catch {}',
    '  })());',
    '});',
    '',
  ].join('\n');

  serverApp.get('/sw.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Service-Worker-Allowed', '/');
    res.status(200).send(KILL_SW_SCRIPT);
  });

  serverApp.get('/registerSW.js', (_req, res) => {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.status(200).send('// Service Worker disabled on Lumina Desktop\n');
  });

  serverApp.use(
    express.static(distDir, {
      etag: false,
      lastModified: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        } else {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );
  serverApp.use((_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.sendFile(path.join(distDir, 'index.html'));
  });

  const getOrCreateLocalTlsCredentials = async () => {
    if (!selfsigned || typeof selfsigned.generate !== 'function') return null;
    const currentIps = getLanIpv4Addresses().sort();
    const cacheFile = path.join(app.getPath('userData'), 'lumina-local-tls.json');
    try {
      if (fs.existsSync(cacheFile)) {
        const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
        const cachedIps = Array.isArray(cached.ips) ? cached.ips : [];
        const hasAllCurrentIps = currentIps.every((ip) => cachedIps.includes(ip));
        const validForWeek =
          typeof cached.expiresAt === 'number' && cached.expiresAt > Date.now() + 7 * 86400 * 1000;
        if (cached.key && cached.cert && hasAllCurrentIps && validForWeek) {
          return { key: cached.key, cert: cached.cert };
        }
      }
    } catch {
      // regenerate certificate if cache cannot be read
    }

    const altNames = [
      { type: 2, value: 'localhost' },
      { type: 7, ip: '127.0.0.1' },
      ...currentIps.map((ip) => ({ type: 7, ip })),
    ];
    const pems = await Promise.resolve(
      selfsigned.generate([{ name: 'commonName', value: 'Lumina Worship Local' }], {
        notAfterDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        keySize: 2048,
        algorithm: 'sha256',
        extensions: [
          { name: 'basicConstraints', cA: false },
          { name: 'keyUsage', digitalSignature: true, keyEncipherment: true },
          { name: 'extKeyUsage', serverAuth: true },
          { name: 'subjectAltName', altNames },
        ],
      })
    );
    if (!pems || !pems.private || !pems.cert) return null;

    try {
      fs.writeFileSync(
        cacheFile,
        JSON.stringify({
          key: pems.private,
          cert: pems.cert,
          ips: currentIps,
          expiresAt: Date.now() + 365 * 86400 * 1000,
        }),
        'utf8'
      );
    } catch {
      // ignore cache write failure
    }
    return { key: pems.private, cert: pems.cert };
  };

  const startLocalHttpsCompanion = async (preferredPort) => {
    try {
      const creds = await getOrCreateLocalTlsCredentials();
      if (!creds) return;
      const httpsSrv = https.createServer({ key: creds.key, cert: creds.cert }, serverApp);
      const tryListenHttps = (port) => {
        httpsSrv.once('error', (err) => {
          if (err && err.code === 'EADDRINUSE' && port !== 0) {
            tryListenHttps(0);
          }
        });
        httpsSrv.listen(port, '0.0.0.0', () => {
          const addr = httpsSrv.address();
          boundHttpsPort = typeof addr === 'object' && addr ? addr.port : port;
          localHttpsServer = httpsSrv;
        });
      };
      tryListenHttps(preferredPort);
    } catch {
      // Companion HTTPS is optional; keep HTTP running cleanly
    }
  };

  return new Promise((resolve, reject) => {
    const srv = http.createServer(serverApp);
    const tryListen = (preferredPort) => {
      srv.once('error', (err) => {
        if (err && err.code === 'EADDRINUSE' && preferredPort !== 0) {
          tryListen(0);
        } else {
          reject(err);
        }
      });
      srv.listen(preferredPort, '0.0.0.0', () => {
        const addr = srv.address();
        boundPort = typeof addr === 'object' && addr ? addr.port : 3791;
        localServer = srv;
        void startLocalHttpsCompanion(boundPort + 1);
        resolve(`http://127.0.0.1:${boundPort}`);
      });
    };
    tryListen(3791);
  });
}

function getSerializedDisplays() {
  const primary = screen.getPrimaryDisplay();
  const all = screen.getAllDisplays();

  // Sort primary first, then external displays left-to-right
  const sorted = [...all].sort((a, b) => {
    if (a.id === primary.id) return -1;
    if (b.id === primary.id) return 1;
    return a.bounds.x - b.bounds.x;
  });

  return sorted.map((d, idx) => ({
    id: d.id,
    index: idx + 1,
    isPrimary: d.id === primary.id,
    label: d.label || (d.id === primary.id ? 'Principal' : `Externo ${idx}`),
    width: d.bounds.width,
    height: d.bounds.height,
    x: d.bounds.x,
    y: d.bounds.y,
  }));
}

function getOutputStatus() {
  return {
    projectorOpen: Boolean(projectorWindow && !projectorWindow.isDestroyed()),
    stageOpen: Boolean(stageWindow && !stageWindow.isDestroyed()),
    projectorDisplayId,
    stageDisplayId,
  };
}

function notifyDisplaysChanged() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('lumina:displays-changed', getSerializedDisplays());
  }
}

function notifyOutputsChanged() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('lumina:outputs-changed', getOutputStatus());
  }
}

function resolveTargetDisplay(kind, requestedDisplayId) {
  const all = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();

  if (typeof requestedDisplayId === 'number') {
    const found = all.find((d) => d.id === requestedDisplayId);
    if (found) return found;
  }

  const externals = all.filter((d) => d.id !== primary.id);
  if (kind === 'projector') {
    return externals[0] || primary;
  }
  return externals[1] || externals[0] || primary;
}

function applyOutputWindowPresentation(win, kind, bounds, isSecondary) {
  if (!win || win.isDestroyed()) return;
  try {
    if (win.isMinimized()) win.restore();
  } catch {
    // ignore
  }
  if (isSecondary) {
    // On Windows, a borderless topmost window sized to exact display bounds stays visible
    // even when the operator window is minimized or loses focus (unlike exclusive fullscreen).
    try {
      if (win.isFullScreen()) win.setFullScreen(false);
    } catch {
      // ignore
    }
    try {
      win.setSkipTaskbar(true);
    } catch {
      // ignore
    }
    try {
      win.setMinimizable(false);
    } catch {
      // ignore
    }
    try {
      win.setBounds(bounds);
    } catch {
      // ignore
    }
    try {
      win.setAlwaysOnTop(true, kind === 'projector' ? 'screen-saver' : 'floating');
    } catch {
      // ignore
    }
    try {
      win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    } catch {
      // ignore
    }
    win.showInactive();
  } else {
    try {
      win.setBounds(bounds);
    } catch {
      // ignore
    }
    win.setFullScreen(true);
    win.show();
  }
}

function keepSecondaryOutputsVisible() {
  for (const win of [projectorWindow, stageWindow]) {
    if (!win || win.isDestroyed() || win.__luminaClosing || !win.__luminaIsSecondary) continue;
    if (win.isMinimized() || !win.isVisible()) {
      applyOutputWindowPresentation(
        win,
        win.__luminaKind || 'projector',
        win.__luminaBounds,
        true
      );
    } else if (win.__luminaKind === 'projector') {
      try {
        win.setAlwaysOnTop(true, 'screen-saver');
      } catch {
        // ignore
      }
    }
  }
}

function openOutputWindow(kind, requestedDisplayId) {
  const targetDisplay = resolveTargetDisplay(kind, requestedDisplayId);
  const { x, y, width, height } = targetDisplay.bounds;
  const bounds = { x, y, width, height };
  const isSecondary = targetDisplay.id !== screen.getPrimaryDisplay().id;

  const existing = kind === 'projector' ? projectorWindow : stageWindow;
  if (existing && !existing.isDestroyed()) {
    existing.__luminaIsSecondary = isSecondary;
    existing.__luminaBounds = bounds;
    existing.__luminaKind = kind;
    existing.__luminaClosing = false;
    applyOutputWindowPresentation(existing, kind, bounds, isSecondary);
    if (kind === 'projector') projectorDisplayId = targetDisplay.id;
    else stageDisplayId = targetDisplay.id;
    notifyOutputsChanged();
    return getOutputStatus();
  }

  const iconPath = fs.existsSync(path.join(__dirname, 'assets', 'icon.png'))
    ? path.join(__dirname, 'assets', 'icon.png')
    : path.join(__dirname, '..', 'dist', 'pwa-512x512.png');
  const win = new BrowserWindow({
    x,
    y,
    width,
    height,
    title: kind === 'projector' ? 'Projetor — Lumina Worship' : 'Retorno de Palco — Lumina Worship',
    icon: iconPath,
    backgroundColor: '#000000',
    frame: false,
    autoHideMenuBar: true,
    fullscreen: !isSecondary,
    fullscreenable: true,
    enableLargerThanScreen: true,
    resizable: !isSecondary,
    movable: !isSecondary,
    minimizable: !isSecondary,
    maximizable: !isSecondary,
    skipTaskbar: isSecondary,
    show: false,
    alwaysOnTop: isSecondary,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  attachWindowNavigationGuards(win);
  win.__luminaIsSecondary = isSecondary;
  win.__luminaBounds = bounds;
  win.__luminaKind = kind;
  win.__luminaClosing = false;

  win.setMenuBarVisibility(false);
  win.loadURL(`${appBaseUrl}/?mode=${kind}`);

  // ESC always closes the frameless Projector / Stage Return window and returns to Operator Studio
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'Escape') {
      event.preventDefault();
      if (!win.isDestroyed()) {
        win.__luminaClosing = true;
        win.close();
      }
    }
  });

  win.on('close', () => {
    win.__luminaClosing = true;
  });

  // Prevent OS/taskbar minimize gestures (e.g. minimizing operator or Win+D) from hiding the live 2nd-screen output
  win.on('minimize', () => {
    if (win.__luminaClosing || !win.__luminaIsSecondary) return;
    setImmediate(() => {
      if (!win.isDestroyed() && !win.__luminaClosing) {
        applyOutputWindowPresentation(win, kind, win.__luminaBounds || bounds, true);
      }
    });
  });

  win.once('ready-to-show', () => {
    applyOutputWindowPresentation(win, kind, bounds, isSecondary);
  });

  win.on('closed', () => {
    if (kind === 'projector') {
      projectorWindow = null;
      projectorDisplayId = null;
    } else {
      stageWindow = null;
      stageDisplayId = null;
    }
    notifyOutputsChanged();
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isMinimized()) {
      mainWindow.focus();
    }
  });

  if (kind === 'projector') {
    projectorWindow = win;
    projectorDisplayId = targetDisplay.id;
  } else {
    stageWindow = win;
    stageDisplayId = targetDisplay.id;
  }

  notifyOutputsChanged();
  return getOutputStatus();
}

function closeOutputWindow(kind) {
  const target = kind === 'projector' ? projectorWindow : stageWindow;
  if (target && !target.isDestroyed()) {
    target.__luminaClosing = true;
    target.close();
  }
  return getOutputStatus();
}

// --- Independent Native Desktop Windows for Separate Modules ---
const MODULE_WINDOW_SPECS = {
  studio: {
    title: 'Estúdio de Artes — Lumina Worship',
    width: 1380,
    height: 880,
    minWidth: 1024,
    minHeight: 660,
    bg: '#090C10',
  },
  'emet-pc': {
    title: 'Emet · Estudo Bíblico e Sermões',
    width: 1320,
    height: 860,
    minWidth: 980,
    minHeight: 640,
    bg: '#111214',
  },
  dmx: {
    title: 'Mesa DMX · Iluminação — Lumina Worship',
    width: 1260,
    height: 820,
    minWidth: 940,
    minHeight: 620,
    bg: '#090C10',
  },
  'instagram-live': {
    title: 'Live Instagram (9:16) — Lumina Worship',
    width: 1220,
    height: 840,
    minWidth: 920,
    minHeight: 640,
    bg: '#090C10',
  },
};

/** @type {Map<string, import('electron').BrowserWindow>} */
const moduleWindows = new Map();

function getOpenModulesStatus() {
  return {
    studio: Boolean(moduleWindows.get('studio') && !moduleWindows.get('studio').isDestroyed()),
    'emet-pc': Boolean(moduleWindows.get('emet-pc') && !moduleWindows.get('emet-pc').isDestroyed()),
    dmx: Boolean(moduleWindows.get('dmx') && !moduleWindows.get('dmx').isDestroyed()),
    'instagram-live': Boolean(
      moduleWindows.get('instagram-live') && !moduleWindows.get('instagram-live').isDestroyed()
    ),
  };
}

function notifyModulesChanged() {
  const status = getOpenModulesStatus();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('lumina:modules-changed', status);
  }
  for (const win of moduleWindows.values()) {
    if (win && !win.isDestroyed()) {
      win.webContents.send('lumina:modules-changed', status);
    }
  }
}

function resolveDefaultIconPath() {
  return fs.existsSync(path.join(__dirname, 'assets', 'icon.png'))
    ? path.join(__dirname, 'assets', 'icon.png')
    : path.join(__dirname, '..', 'dist', 'pwa-512x512.png');
}

function resolveEmetIconPath() {
  const candidates = [
    path.join(__dirname, 'assets', 'emet-icon.png'),
    path.join(process.resourcesPath || '', 'emet-icon.ico'),
    path.join(__dirname, 'assets', 'emet-icon.ico'),
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return resolveDefaultIconPath();
}

function isMainWindowOpen() {
  return Boolean(mainWindow && !mainWindow.isDestroyed());
}

function notifyMainWindowStateChanged() {
  const open = isMainWindowOpen();
  for (const win of moduleWindows.values()) {
    if (win && !win.isDestroyed()) {
      win.webContents.send('lumina:main-window-state-changed', open);
    }
  }
}

function hasEmetLaunchArg(argv) {
  if (!Array.isArray(argv)) return false;
  return argv.some((arg) => {
    const normalized = String(arg || '').trim().toLowerCase();
    return normalized === '--emet' || normalized === '/emet' || normalized === '--mode=emet-pc';
  });
}

function openModuleWindow(moduleId, options = {}) {
  const key = typeof moduleId === 'string' ? moduleId.trim() : '';
  const spec = MODULE_WINDOW_SPECS[key];
  if (!spec) {
    return getOpenModulesStatus();
  }

  const existing = moduleWindows.get(key);
  if (existing && !existing.isDestroyed()) {
    if (existing.isMinimized()) {
      existing.restore();
    }
    existing.show();
    existing.focus();
    notifyModulesChanged();
    return getOpenModulesStatus();
  }

  const primary = screen.getPrimaryDisplay();
  const { width: workW, height: workH } = primary.workAreaSize;
  const iconPath = key === 'emet-pc' ? resolveEmetIconPath() : resolveDefaultIconPath();

  const win = new BrowserWindow({
    width: Math.min(spec.width, workW - 36),
    height: Math.min(spec.height, workH - 36),
    minWidth: Math.min(spec.minWidth, workW - 36),
    minHeight: Math.min(spec.minHeight, workH - 36),
    title: spec.title,
    icon: iconPath,
    backgroundColor: spec.bg,
    frame: true,
    minimizable: true,
    maximizable: true,
    resizable: true,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  attachWindowNavigationGuards(win);
  win.setMenuBarVisibility(false);

  const params = new URLSearchParams({ mode: key });
  if (key === 'studio' && options && typeof options.artId === 'string' && options.artId.trim()) {
    params.set('artId', options.artId.trim().slice(0, 120));
  }
  win.loadURL(`${appBaseUrl}/?${params.toString()}`);

  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) {
      win.show();
      win.focus();
    }
  });

  win.on('closed', () => {
    if (moduleWindows.get(key) === win) {
      moduleWindows.delete(key);
    }
    notifyModulesChanged();
  });

  moduleWindows.set(key, win);
  notifyModulesChanged();
  return getOpenModulesStatus();
}

function closeModuleWindow(moduleId) {
  const key = typeof moduleId === 'string' ? moduleId.trim() : '';
  const target = moduleWindows.get(key);
  if (target && !target.isDestroyed()) {
    target.close();
  }
  return getOpenModulesStatus();
}

function attachWindowNavigationGuards(win) {
  if (!win || win.isDestroyed() || !win.webContents) return;
  let allowedOrigin = '';
  try {
    allowedOrigin = new URL(appBaseUrl).origin;
  } catch {
    allowedOrigin = '';
  }
  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:') {
        void shell.openExternal(parsed.toString());
      }
    } catch {
      // ignore invalid URLs
    }
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, targetUrl) => {
    if (!allowedOrigin) return;
    try {
      const parsed = new URL(targetUrl);
      if (parsed.origin !== allowedOrigin) {
        event.preventDefault();
        if (parsed.protocol === 'https:') {
          void shell.openExternal(parsed.toString());
        }
      }
    } catch {
      event.preventDefault();
    }
  });
}

function focusMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }
    mainWindow.show();
    mainWindow.focus();
    return true;
  }
  return false;
}

function createMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    focusMainWindow();
    return;
  }
  const primary = screen.getPrimaryDisplay();
  const { width, height } = primary.workAreaSize;
  const iconPath = resolveDefaultIconPath();

  mainWindow = new BrowserWindow({
    width: Math.min(1480, width),
    height: Math.min(920, height),
    minWidth: 1120,
    minHeight: 680,
    title: 'Lumina Worship — Painel do Operador',
    icon: iconPath,
    backgroundColor: '#090C10',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  attachWindowNavigationGuards(mainWindow);

  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadURL(appBaseUrl);

  // Keep secondary projector & stage return windows alive and visible when operator minimizes/hides main window
  mainWindow.on('minimize', () => {
    setImmediate(keepSecondaryOutputsVisible);
  });
  mainWindow.on('hide', () => {
    setImmediate(keepSecondaryOutputsVisible);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (projectorWindow && !projectorWindow.isDestroyed()) {
      projectorWindow.__luminaClosing = true;
      projectorWindow.close();
    }
    if (stageWindow && !stageWindow.isDestroyed()) {
      stageWindow.__luminaClosing = true;
      stageWindow.close();
    }
    // Keep Emet PC open independently when Lumina Worship is closed
    for (const [modKey, modWin] of Array.from(moduleWindows.entries())) {
      if (modKey === 'emet-pc') continue;
      if (modWin && !modWin.isDestroyed()) {
        modWin.close();
      }
      moduleWindows.delete(modKey);
    }
    notifyModulesChanged();
    notifyMainWindowStateChanged();
  });

  notifyMainWindowStateChanged();
}

// --- GitHub Auto-Updater (Zero-config for public repos; optional encrypted token for private repos) ---
const REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

function normalizeRepoSlug(raw) {
  let s = String(raw || '').trim();
  s = s.replace(/^https?:\/\/(www\.)?github\.com\//i, '');
  s = s.replace(/\.git$/i, '');
  s = s.replace(/^\/+|\/+$/g, '');
  const parts = s.split('/').filter(Boolean);
  if (parts.length >= 2) {
    s = `${parts[0]}/${parts[1]}`;
  }
  return REPO_PATTERN.test(s) ? s : '';
}

function getBuiltInRepo() {
  // 1. Baked-in repository file generated automatically by GitHub Actions
  try {
    const defaultsPath = path.join(__dirname, 'updater-defaults.json');
    if (fs.existsSync(defaultsPath)) {
      const parsed = JSON.parse(fs.readFileSync(defaultsPath, 'utf8'));
      const slug = normalizeRepoSlug(parsed && parsed.repo);
      if (slug) return slug;
    }
  } catch {
    // ignore
  }

  // 2. Fallback to resources/app-update.yml generated by electron-builder
  try {
    const ymlPath = path.join(process.resourcesPath || '', 'app-update.yml');
    if (fs.existsSync(ymlPath)) {
      const content = fs.readFileSync(ymlPath, 'utf8');
      const ownerMatch = content.match(/^owner:\s*['"]?([A-Za-z0-9_.-]+)['"]?/m);
      const repoMatch = content.match(/^repo:\s*['"]?([A-Za-z0-9_.-]+)['"]?/m);
      if (ownerMatch && repoMatch) {
        const slug = normalizeRepoSlug(`${ownerMatch[1]}/${repoMatch[1]}`);
        if (slug) return slug;
      }
    }
  } catch {
    // ignore
  }

  // 3. Fallback to package.json repository field if defined
  try {
    const pkgPath = path.join(__dirname, '..', 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      const rawRepo =
        typeof pkg.repository === 'string'
          ? pkg.repository
          : pkg.repository && typeof pkg.repository.url === 'string'
            ? pkg.repository.url
            : '';
      const slug = normalizeRepoSlug(rawRepo);
      if (slug) return slug;
    }
  } catch {
    // ignore
  }

  return '';
}

let updaterInitialized = false;
let updaterState = {
  status: 'unconfigured',
  currentVersion: app.getVersion(),
  availableVersion: undefined,
  releaseNotes: undefined,
  downloadPercent: undefined,
  errorMessage: undefined,
  repo: '',
  hasToken: false,
  lastCheckedAt: undefined,
};

function getUpdaterConfigPath() {
  return path.join(app.getPath('userData'), 'github-updater-config.json');
}

function readUpdaterConfig() {
  const builtInRepo = getBuiltInRepo();
  try {
    const filePath = getUpdaterConfigPath();
    if (!fs.existsSync(filePath)) return { repo: builtInRepo, token: '' };
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const savedRepo = normalizeRepoSlug(parsed.repo);
    let token = '';
    if (typeof parsed.encryptedToken === 'string' && parsed.encryptedToken && safeStorage.isEncryptionAvailable()) {
      try {
        token = safeStorage.decryptString(Buffer.from(parsed.encryptedToken, 'base64'));
      } catch {
        token = '';
      }
    }
    return { repo: savedRepo || builtInRepo, token };
  } catch {
    return { repo: builtInRepo, token: '' };
  }
}

function writeUpdaterConfig({ repo, token, clearToken }) {
  const existing = readUpdaterConfig();
  const rawRepo = String(repo || '').trim();
  const cleanRepo = rawRepo ? normalizeRepoSlug(rawRepo) : getBuiltInRepo();
  if (rawRepo && !cleanRepo) {
    throw new Error('Formato inválido de repositório. Use usuario/repositorio (ex: minhaigreja/lumina-worship).');
  }

  let nextToken = existing.token;
  if (clearToken) {
    nextToken = '';
  } else if (typeof token === 'string' && token.trim().length > 0) {
    nextToken = token.trim();
  }

  let encryptedToken = '';
  if (nextToken) {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error('Criptografia segura do sistema indisponível para salvar o token.');
    }
    encryptedToken = safeStorage.encryptString(nextToken).toString('base64');
  }

  const filePath = getUpdaterConfigPath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(
    filePath,
    JSON.stringify({ repo: cleanRepo, encryptedToken }, null, 2),
    { encoding: 'utf8', mode: 0o600 }
  );

  return { repo: cleanRepo, hasToken: Boolean(nextToken) };
}

function emitUpdaterState(patch) {
  updaterState = { ...updaterState, ...patch, currentVersion: app.getVersion() };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('lumina:updater-state-changed', updaterState);
  }
  return updaterState;
}

function normalizeReleaseNotes(notes) {
  if (!notes) return undefined;
  if (typeof notes === 'string') return stripHtml(notes).slice(0, 600);
  if (Array.isArray(notes)) {
    return notes
      .map((item) => (item && item.note ? stripHtml(item.note) : ''))
      .filter(Boolean)
      .join(' ')
      .slice(0, 600);
  }
  return undefined;
}

function configureAutoUpdaterFeed() {
  const { repo, token } = readUpdaterConfig();
  if (!repo) {
    emitUpdaterState({
      status: 'unconfigured',
      repo: '',
      hasToken: Boolean(token),
      errorMessage: undefined,
    });
    return false;
  }

  if (!autoUpdater) {
    emitUpdaterState({
      status: 'error',
      repo,
      hasToken: Boolean(token),
      errorMessage: 'Módulo de atualização disponível apenas no aplicativo instalado.',
    });
    return false;
  }

  const [owner, repoName] = repo.split('/');
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.allowDowngrade = false;
  autoUpdater.setFeedURL({
    provider: 'github',
    owner,
    repo: repoName,
    private: Boolean(token),
    ...(token ? { token } : {}),
  });

  emitUpdaterState({
    repo,
    hasToken: Boolean(token),
    status: updaterState.status === 'unconfigured' ? 'idle' : updaterState.status,
  });
  return true;
}

function initAutoUpdaterEvents() {
  if (updaterInitialized || !autoUpdater) return;
  updaterInitialized = true;

  autoUpdater.on('checking-for-update', () => {
    emitUpdaterState({ status: 'checking', errorMessage: undefined });
  });

  autoUpdater.on('update-available', (info) => {
    emitUpdaterState({
      status: 'available',
      availableVersion: info && info.version ? String(info.version) : undefined,
      releaseNotes: normalizeReleaseNotes(info && info.releaseNotes),
      downloadPercent: 0,
      errorMessage: undefined,
      lastCheckedAt: Date.now(),
    });
  });

  autoUpdater.on('update-not-available', () => {
    emitUpdaterState({
      status: 'up-to-date',
      availableVersion: undefined,
      downloadPercent: undefined,
      errorMessage: undefined,
      lastCheckedAt: Date.now(),
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    emitUpdaterState({
      status: 'downloading',
      downloadPercent: Math.round(Number(progress && progress.percent) || 0),
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    emitUpdaterState({
      status: 'downloaded',
      availableVersion: info && info.version ? String(info.version) : updaterState.availableVersion,
      downloadPercent: 100,
      errorMessage: undefined,
    });
  });

  autoUpdater.on('error', (err) => {
    const msg = err && err.message ? String(err.message) : 'Erro ao verificar atualização.';
    const friendly =
      msg.includes('404') || msg.includes('401') || msg.includes('403')
        ? 'Não foi possível acessar a Release no GitHub. Confirme se já existe uma Release publicada no repositório público.'
        : msg.includes('ENOTFOUND') || msg.includes('ERR_INTERNET_DISCONNECTED')
          ? 'Sem conexão com a internet para verificar atualizações.'
          : msg.slice(0, 220);
    emitUpdaterState({
      status: 'error',
      errorMessage: friendly,
      lastCheckedAt: Date.now(),
    });
  });
}

async function runUpdateCheck() {
  initAutoUpdaterEvents();
  if (IS_DEV) {
    return emitUpdaterState({
      status: 'error',
      errorMessage: 'A auto-atualização funciona apenas no aplicativo Windows instalado (.exe).',
    });
  }
  const ok = configureAutoUpdaterFeed();
  if (!ok || !autoUpdater) return updaterState;
  try {
    await autoUpdater.checkForUpdates();
  } catch (err) {
    emitUpdaterState({
      status: 'error',
      errorMessage: err instanceof Error ? err.message.slice(0, 220) : 'Falha ao consultar o GitHub.',
    });
  }
  return updaterState;
}

// Keep live projection, countdowns, DMX, and Wi-Fi sync running smoothly even when operator minimizes the window
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
// Enable navigator.bluetooth.getDevices() for zero-prompt auto-reconnect to last paired BLE MIDI controller
app.commandLine.appendSwitch('enable-experimental-web-platform-features');

async function clearDesktopRenderCachesSafely() {
  try {
    await session.defaultSession.clearCache();
  } catch {
    // ignore HTTP cache cleanup failures
  }
  try {
    // Wipe only stale Service Workers and CacheStorage so Workbox precaches from older
    // builds never mask updated UI bundles. localstorage and indexdb stay untouched.
    await session.defaultSession.clearStorageData({
      storages: ['serviceworkers', 'cachestorage'],
    });
  } catch {
    // ignore storage cleanup failures
  }
}

let desktopReady = false;
let pendingSecondInstanceTarget = null;

function openOrFocusTarget(target) {
  if (target === 'emet-pc') {
    openModuleWindow('emet-pc');
    return;
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    focusMainWindow();
  } else {
    createMainWindow();
  }
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    const target = hasEmetLaunchArg(commandLine) ? 'emet-pc' : 'main';
    if (desktopReady) {
      openOrFocusTarget(target);
    } else {
      pendingSecondInstanceTarget = target;
    }
  });

  app.whenReady().then(async () => {
    if (!IS_DEV) {
      await clearDesktopRenderCachesSafely();
      appBaseUrl = await startEmbeddedServer();
    }

    const ses = session.defaultSession;
    const ALLOWED_PERMISSIONS = new Set([
      'serial',
      'media',
      'midi',
      'midiSysex',
      'bluetooth',
      'bluetoothScanning',
    ]);
    ses.setPermissionCheckHandler((_webContents, permission) => ALLOWED_PERMISSIONS.has(permission));
    if (typeof ses.setPermissionRequestHandler === 'function') {
      ses.setPermissionRequestHandler((_webContents, permission, callback) => {
        callback(ALLOWED_PERMISSIONS.has(permission));
      });
    }
    ses.setDevicePermissionHandler(
      (details) =>
        Boolean(details) &&
        (details.deviceType === 'serial' ||
          details.deviceType === 'bluetooth' ||
          details.deviceType === 'hid')
    );

    // Live Bluetooth LE device scanner bridge for in-app selection (MIDI & controllers)
    let pendingBleSelectCallback = null;
    let lastBleDevicesSignature = '';
    const emitBleEvent = (channel, payload) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(channel, payload);
      }
      const dmxWin = moduleWindows.get('dmx');
      if (dmxWin && !dmxWin.isDestroyed()) {
        dmxWin.webContents.send(channel, payload);
      }
    };
    const clearPendingBleScan = (selectedDeviceId = '') => {
      const cb = pendingBleSelectCallback;
      pendingBleSelectCallback = null;
      lastBleDevicesSignature = '';
      if (typeof cb === 'function') {
        try {
          cb(selectedDeviceId || '');
        } catch {
          // callback may already have resolved
        }
      }
      emitBleEvent('lumina:ble-scan-stopped', { selectedDeviceId: selectedDeviceId || null });
    };

    app.on('web-contents-created', (_event, contents) => {
      let ownBleCallback = null;
      contents.on('select-bluetooth-device', (event, deviceList, callback) => {
        event.preventDefault();
        if (pendingBleSelectCallback && pendingBleSelectCallback !== ownBleCallback) {
          try {
            pendingBleSelectCallback('');
          } catch {
            // ignore previously resolved callback
          }
        }
        ownBleCallback = callback;
        pendingBleSelectCallback = callback;
        const cleanList = Array.isArray(deviceList)
          ? deviceList.map((d) => ({
              deviceId: String(d.deviceId || ''),
              deviceName: String(d.deviceName || '').trim() || 'Dispositivo Bluetooth sem nome',
            }))
          : [];
        const sig = cleanList.map((d) => `${d.deviceId}:${d.deviceName}`).join('|');
        if (sig !== lastBleDevicesSignature) {
          lastBleDevicesSignature = sig;
          emitBleEvent('lumina:ble-scan-devices', cleanList);
        }
      });
      const cleanupOwnBle = () => {
        if (ownBleCallback && pendingBleSelectCallback === ownBleCallback) {
          clearPendingBleScan('');
        }
        ownBleCallback = null;
      };
      contents.on('did-start-navigation', (_navEvent, _url, _isInPlace, isMainFrame) => {
        if (isMainFrame) cleanupOwnBle();
      });
      contents.once('destroyed', cleanupOwnBle);
    });

    ipcMain.handle('lumina:ble-select-device', (_event, deviceId) => {
      const id = typeof deviceId === 'string' ? deviceId : '';
      clearPendingBleScan(id);
      return Boolean(id);
    });

    ipcMain.handle('lumina:ble-cancel-scan', () => {
      clearPendingBleScan('');
      return true;
    });
    ses.on('select-serial-port', (event, portList, webContents, callback) => {
      event.preventDefault();
      if (!Array.isArray(portList) || portList.length === 0) {
        callback('');
        return;
      }
      if (portList.length === 1) {
        callback(portList[0].portId);
        return;
      }
      const dmxIdx = portList.findIndex((p) => {
        const vid = String(p.vendorId || '').toLowerCase();
        const label = `${p.displayName || ''} ${p.portName || ''}`.toLowerCase();
        return (
          vid === '0403' ||
          label.includes('ftdi') ||
          label.includes('enttec') ||
          label.includes('dmx')
        );
      });
      const parentWin = BrowserWindow.fromWebContents(webContents) || mainWindow || undefined;
      const buttons = portList.map((p) => {
        const name = p.displayName || p.portName || 'Porta Serial';
        const portTag = p.portName && p.displayName && p.portName !== p.displayName ? ` (${p.portName})` : '';
        const vidPid = p.vendorId ? ` · USB ${p.vendorId}:${p.productId || '----'}` : '';
        return `${name}${portTag}${vidPid}`;
      });
      const cancelId = buttons.length;
      buttons.push('Cancelar');
      void dialog
        .showMessageBox(parentWin, {
          type: 'question',
          title: 'Selecionar Interface USB-DMX',
          message: 'Mais de uma porta serial foi encontrada neste computador.',
          detail: 'Escolha qual porta corresponde ao seu cabo ou interface USB-DMX:',
          buttons,
          defaultId: dmxIdx >= 0 ? dmxIdx : 0,
          cancelId,
          noLink: true,
        })
        .then(({ response }) => {
          if (response >= 0 && response < portList.length) {
            callback(portList[response].portId);
          } else {
            callback('');
          }
        })
        .catch(() => {
          callback(portList[dmxIdx >= 0 ? dmxIdx : 0].portId);
        });
    });

    ipcMain.handle('lumina:get-displays', () => getSerializedDisplays());
    ipcMain.handle('lumina:get-outputs', () => getOutputStatus());
    ipcMain.handle('lumina:open-output', (_event, kind, displayId) =>
      openOutputWindow(kind === 'stage' ? 'stage' : 'projector', displayId)
    );
    ipcMain.handle('lumina:close-output', (_event, kind) =>
      closeOutputWindow(kind === 'stage' ? 'stage' : 'projector')
    );
    ipcMain.handle('lumina:get-open-modules', () => getOpenModulesStatus());
    ipcMain.handle('lumina:open-module', (_event, moduleId, options) =>
      openModuleWindow(moduleId, options)
    );
    ipcMain.handle('lumina:close-module', (_event, moduleId) => closeModuleWindow(moduleId));
    ipcMain.handle('lumina:focus-main-window', () => focusMainWindow());
    ipcMain.handle('lumina:is-main-window-open', () => isMainWindowOpen());

    // Auto-updater IPC bridge
    ipcMain.handle('lumina:updater-get-state', () => {
      configureAutoUpdaterFeed();
      return updaterState;
    });

    ipcMain.handle('lumina:updater-save-config', (_event, payload) => {
      try {
        const saved = writeUpdaterConfig(payload || {});
        emitUpdaterState({
          repo: saved.repo,
          hasToken: saved.hasToken,
          status: saved.repo ? 'idle' : 'unconfigured',
          errorMessage: undefined,
        });
        configureAutoUpdaterFeed();
        return updaterState;
      } catch (err) {
        return emitUpdaterState({
          status: 'error',
          errorMessage: err instanceof Error ? err.message : 'Erro ao salvar configuração.',
        });
      }
    });

    ipcMain.handle('lumina:updater-check', async () => runUpdateCheck());

    ipcMain.handle('lumina:updater-download', async () => {
      if (!autoUpdater) return updaterState;
      try {
        emitUpdaterState({ status: 'downloading', downloadPercent: 0, errorMessage: undefined });
        await autoUpdater.downloadUpdate();
      } catch (err) {
        emitUpdaterState({
          status: 'error',
          errorMessage: err instanceof Error ? err.message.slice(0, 220) : 'Falha ao baixar atualização.',
        });
      }
      return updaterState;
    });

  ipcMain.handle('lumina:updater-install', () => {
    if (autoUpdater && updaterState.status === 'downloaded') {
      autoUpdater.quitAndInstall(false, true);
    }
  });

  ipcMain.handle('lumina:open-external-url', async (_event, rawUrl) => {
    if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0 || rawUrl.length > 1024) {
      return false;
    }
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol !== 'https:') {
        return false;
      }
      await shell.openExternal(parsed.toString());
      return true;
    } catch {
      return false;
    }
  });

  let igLivePowerBlockerId = null;
  const syncIgLivePowerBlocker = (liveStatusState) => {
    const active =
      liveStatusState === 'starting' ||
      liveStatusState === 'live' ||
      liveStatusState === 'reconnecting';
    if (active) {
      if (igLivePowerBlockerId === null || !powerSaveBlocker.isStarted(igLivePowerBlockerId)) {
        igLivePowerBlockerId = powerSaveBlocker.start('prevent-app-suspension');
      }
    } else if (igLivePowerBlockerId !== null) {
      try {
        if (powerSaveBlocker.isStarted(igLivePowerBlockerId)) {
          powerSaveBlocker.stop(igLivePowerBlockerId);
        }
      } catch {
        // ignore
      }
      igLivePowerBlockerId = null;
    }
  };

  // Instagram Live (9:16 FFmpeg RTMPS) controller
  const igLiveController = createInstagramLiveController({
    onStatusChange: (status) => {
      syncIgLivePowerBlocker(status?.state);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('lumina:ig-live-status', status);
      }
      const igWin = moduleWindows.get('instagram-live');
      if (igWin && !igWin.isDestroyed()) {
        igWin.webContents.send('lumina:ig-live-status', status);
      }
    },
  });
  global.__luminaIgLiveController = igLiveController;

  ipcMain.handle('lumina:ig-live-get-status', () => igLiveController.getStatus());
  ipcMain.handle('lumina:ig-live-start', (_event, payload) =>
    igLiveController.start(payload || {})
  );
  ipcMain.on('lumina:ig-live-write-chunk', (_event, chunk, spawnSeq) => {
    igLiveController.writeChunk(chunk, spawnSeq);
  });
  ipcMain.handle('lumina:ig-live-stop', () => igLiveController.stop());

  screen.on('display-added', notifyDisplaysChanged);
  screen.on('display-removed', notifyDisplaysChanged);
  screen.on('display-metrics-changed', notifyDisplaysChanged);

    desktopReady = true;
    const initialTarget = hasEmetLaunchArg(process.argv) ? 'emet-pc' : 'main';
    openOrFocusTarget(initialTarget);
    if (pendingSecondInstanceTarget && pendingSecondInstanceTarget !== initialTarget) {
      openOrFocusTarget(pendingSecondInstanceTarget);
    }
    pendingSecondInstanceTarget = null;

    // Quiet background check 5 seconds after launch if repo is configured (never downloads automatically)
    if (!IS_DEV) {
      setTimeout(() => {
        const cfg = readUpdaterConfig();
        if (cfg.repo) {
          void runUpdateCheck();
        }
      }, 5000);
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        openOrFocusTarget(hasEmetLaunchArg(process.argv) ? 'emet-pc' : 'main');
      }
    });
  });
}

app.on('before-quit', () => {
  if (global.__luminaIgLiveController) {
    try {
      global.__luminaIgLiveController.stop();
    } catch {
      // ignore
    }
  }
});

app.on('window-all-closed', () => {
  if (global.__luminaIgLiveController) {
    try {
      global.__luminaIgLiveController.stop();
    } catch {
      // ignore
    }
  }
  if (localServer) {
    localServer.close();
    localServer = null;
  }
  if (localHttpsServer) {
    localHttpsServer.close();
    localHttpsServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
