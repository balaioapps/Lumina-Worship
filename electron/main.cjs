'use strict';

const { app, BrowserWindow, ipcMain, screen } = require('electron');
const express = require('express');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const IS_DEV = process.env.ELECTRON_DEV === '1';
const DEV_URL = process.env.ELECTRON_DEV_URL || 'http://localhost:3000';

const TRANSLATION_SLUGS = {
  ARA: 'ARA',
  NTLH: 'NTLH',
};

const CACHE_TTL_MS = 1000 * 60 * 60 * 6;
const bibleChapterCache = new Map();
const lyricsSearchCache = new Map();
let nviBooksPromise = null;

let localServer = null;
let appBaseUrl = DEV_URL;
let mainWindow = null;
let projectorWindow = null;
let stageWindow = null;
let projectorDisplayId = null;
let stageDisplayId = null;

function stripHtml(raw) {
  return String(raw || '')
    .replace(/<S>\d+<\/S>/gi, '')
    .replace(/<sup>.*?<\/sup>/gi, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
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

async function getNviBooks() {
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
      const parsed = JSON.parse(rawText);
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

/**
 * Starts an embedded local HTTP server inside the packaged Windows .exe so
 * BroadcastChannel, localStorage, IndexedDB, /api/lyrics, and /api/bible work
 * identically to the full-stack server with zero external dependencies.
 */
async function startEmbeddedServer() {
  const serverApp = express();
  serverApp.use(express.json({ limit: '2mb' }));

  serverApp.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', desktop: true });
  });

  serverApp.get('/api/lyrics/search', async (req, res) => {
    const query = String(req.query.q || '').trim();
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

      const rawList = await upstream.json();
      const seen = new Set();
      const cleaned = [];

      for (const item of rawList) {
        if (item.instrumental) continue;
        let lyrics = String(item.plainLyrics || '').trim();
        if (!lyrics && item.syncedLyrics) {
          lyrics = String(item.syncedLyrics)
            .replace(/^\[\d{2}:\d{2}(?:\.\d{1,3})?\]\s*/gm, '')
            .trim();
        }
        if (!lyrics || lyrics.length < 25) continue;

        const trackName = String(item.trackName || 'Sem título').trim();
        const artistName = String(item.artistName || 'Desconhecido').trim();
        const dedupKey = `${trackName.toLowerCase()}::${artistName.toLowerCase()}`;
        if (seen.has(dedupKey)) continue;
        seen.add(dedupKey);

        cleaned.push({
          id: String(item.id || `${dedupKey}-${cleaned.length}`),
          trackName,
          artistName,
          albumName: String(item.albumName || '').trim(),
          duration: item.duration || 0,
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

  serverApp.get('/api/bible/chapter/:translation/:bookId/:chapter', async (req, res) => {
    const translation = String(req.params.translation || '').toUpperCase();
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
        const chVerses = book && book.chapters && book.chapters[chapter - 1];
        if (!chVerses) {
          res.status(404).json({ error: 'Capítulo não encontrado na tradução NVI.' });
          return;
        }
        const verses = chVerses.map((text, idx) => ({
          verse: idx + 1,
          text: String(text).trim(),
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

      const rawVerses = await upstream.json();
      const verses = rawVerses
        .filter((v) => typeof v.verse === 'number' && typeof v.text === 'string')
        .map((v) => ({ verse: v.verse, text: stripHtml(v.text) }))
        .sort((a, b) => a.verse - b.verse);

      bibleChapterCache.set(cacheKey, {
        data: verses,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });

      res.json({ translation, bookId, chapter, verses, cached: false });
    } catch {
      res.status(504).json({ error: 'Sem resposta do servidor bíblico. Usando acervo offline.' });
    }
  });

  serverApp.get('/api/bible/search/:translation', async (req, res) => {
    const translation = String(req.params.translation || '').toUpperCase();
    const q = String(req.query.q || '').trim();

    if (!['NVI', 'ARA', 'NTLH'].includes(translation) || q.length < 3) {
      res.status(400).json({ error: 'Digite ao menos 3 caracteres para pesquisar na Bíblia.' });
      return;
    }

    if (translation === 'NVI') {
      try {
        const books = await getNviBooks();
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
  let remotePin = String(Math.floor(1000 + Math.random() * 9000));
  let latestRemoteSnapshot = null;
  let boundPort = 3791;
  const operatorStreams = new Set();
  const remoteStreams = new Set();

  const sendSse = (res, event, data) => {
    try {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    } catch {
      // ignore
    }
  };

  const broadcastPresence = () => {
    const payload = { connectedRemotes: remoteStreams.size };
    for (const op of operatorStreams) {
      sendSse(op, 'presence', payload);
    }
  };

  const getLanUrls = (port) => {
    const urls = [];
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

  serverApp.get('/api/remote/info', (_req, res) => {
    res.json({
      pin: remotePin,
      port: boundPort,
      lanUrls: getLanUrls(boundPort),
      connectedRemotes: remoteStreams.size,
    });
  });

  serverApp.post('/api/remote/pin/rotate', (_req, res) => {
    remotePin = String(Math.floor(1000 + Math.random() * 9000));
    for (const client of remoteStreams) {
      sendSse(client, 'auth_error', { reason: 'pin_rotated' });
      client.end();
    }
    remoteStreams.clear();
    broadcastPresence();
    res.json({ pin: remotePin });
  });

  serverApp.get('/api/remote/events', (req, res) => {
    const role = String(req.query.role || 'remote');
    const pin = String(req.query.pin || '');

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();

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
      if (role === 'remote') broadcastPresence();
    });
  });

  serverApp.post('/api/remote/state', (req, res) => {
    latestRemoteSnapshot = req.body || null;
    for (const client of remoteStreams) {
      sendSse(client, 'snapshot', latestRemoteSnapshot);
    }
    res.json({ ok: true, connectedRemotes: remoteStreams.size });
  });

  serverApp.post('/api/remote/command', (req, res) => {
    const body = req.body || {};
    if (String(body.pin || '') !== remotePin) {
      res.status(401).json({ error: 'PIN inválido.' });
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

  const distDir = path.join(__dirname, '..', 'dist');
  serverApp.use(express.static(distDir));
  serverApp.use((_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });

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

function openOutputWindow(kind, requestedDisplayId) {
  const targetDisplay = resolveTargetDisplay(kind, requestedDisplayId);
  const { x, y, width, height } = targetDisplay.bounds;
  const isSecondary = targetDisplay.id !== screen.getPrimaryDisplay().id;

  const existing = kind === 'projector' ? projectorWindow : stageWindow;
  if (existing && !existing.isDestroyed()) {
    existing.setFullScreen(false);
    existing.setBounds({ x, y, width, height });
    existing.setFullScreen(true);
    if (isSecondary) {
      existing.showInactive();
    } else {
      existing.show();
    }
    if (kind === 'projector') projectorDisplayId = targetDisplay.id;
    else stageDisplayId = targetDisplay.id;
    notifyOutputsChanged();
    return getOutputStatus();
  }

  const iconPath = path.join(__dirname, '..', 'build', 'icon.png');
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
    fullscreen: true,
    show: false,
    alwaysOnTop: kind === 'projector' && isSecondary,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.setMenuBarVisibility(false);
  win.loadURL(`${appBaseUrl}/?mode=${kind}`);

  win.once('ready-to-show', () => {
    win.setBounds({ x, y, width, height });
    win.setFullScreen(true);
    // Keep keyboard focus on the Operator window when projecting to 2nd monitor!
    if (isSecondary) {
      win.showInactive();
    } else {
      win.show();
    }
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
    target.close();
  }
  return getOutputStatus();
}

function createMainWindow() {
  const primary = screen.getPrimaryDisplay();
  const { width, height } = primary.workAreaSize;
  const iconPath = path.join(__dirname, '..', 'build', 'icon.png');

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
    },
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadURL(appBaseUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (projectorWindow && !projectorWindow.isDestroyed()) projectorWindow.close();
    if (stageWindow && !stageWindow.isDestroyed()) stageWindow.close();
  });
}

app.whenReady().then(async () => {
  if (!IS_DEV) {
    appBaseUrl = await startEmbeddedServer();
  }

  ipcMain.handle('lumina:get-displays', () => getSerializedDisplays());
  ipcMain.handle('lumina:get-outputs', () => getOutputStatus());
  ipcMain.handle('lumina:open-output', (_event, kind, displayId) =>
    openOutputWindow(kind === 'stage' ? 'stage' : 'projector', displayId)
  );
  ipcMain.handle('lumina:close-output', (_event, kind) =>
    closeOutputWindow(kind === 'stage' ? 'stage' : 'projector')
  );

  screen.on('display-added', notifyDisplaysChanged);
  screen.on('display-removed', notifyDisplaysChanged);
  screen.on('display-metrics-changed', notifyDisplaysChanged);

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (localServer) {
    localServer.close();
    localServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
