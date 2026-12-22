'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const MEDIA_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_MEDIA_BYTES = 250 * 1024 * 1024; // 250 MB per file
const MAX_TOTAL_MEDIA_BYTES = 1024 * 1024 * 1024; // 1 GB total temp quota
const MAX_ACTIVE_UPLOADS = 20;
const MAX_THUMB_BYTES = 250 * 1024; // 250 KB
const MAX_THUMBS_CACHED = 250;
const MAX_ASSET_BYTES = 12 * 1024 * 1024; // 12 MB per relayed asset
const MAX_ASSET_CACHE_TOTAL = 80 * 1024 * 1024; // 80 MB RAM cap
const MAX_ASSETS_CACHED = 60;

const EXT_MIME_MAP = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.mp4': 'video/mp4',
  '.m4v': 'video/x-m4v',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.ogv': 'video/ogg',
  '.mpeg': 'video/mpeg',
  '.mpg': 'video/mpeg',
};

const BLOCKED_MIMES = new Set([
  'image/svg+xml',
  'text/html',
  'application/javascript',
  'text/javascript',
  'application/xhtml+xml',
]);

function safeEqualString(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isLoopbackAddress(addr) {
  const s = String(addr || '');
  return s === '127.0.0.1' || s === '::1' || s === '::ffff:127.0.0.1';
}

function sanitizeDisplayFileName(raw) {
  const base = path.basename(String(raw || 'midia')).trim();
  const clean = base
    .replace(/[\r\n\t\0<>:"/\\|?*]+/g, '_')
    .replace(/\s+/g, ' ')
    .slice(0, 140)
    .trim();
  return clean || 'midia';
}

function sanitizeThumbId(raw) {
  const s = String(raw || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(s)) return null;
  return s;
}

const ALLOWED_MIMES = new Set([...Object.values(EXT_MIME_MAP), 'image/jpg']);

function resolveAllowedMediaType(rawMime, rawName) {
  let normalizedMime = String(rawMime || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  if (normalizedMime === 'image/jpg') normalizedMime = 'image/jpeg';
  const ext = path.extname(String(rawName || '')).toLowerCase();

  if (BLOCKED_MIMES.has(normalizedMime)) return null;

  let mimeType = '';
  if (ALLOWED_MIMES.has(normalizedMime)) {
    mimeType = normalizedMime;
  } else if (EXT_MIME_MAP[ext]) {
    mimeType = EXT_MIME_MAP[ext];
  }

  if (!mimeType || BLOCKED_MIMES.has(mimeType)) return null;
  const kind = mimeType.startsWith('video/') ? 'video' : 'image';
  return { mimeType, kind };
}

function registerRemoteMediaRoutes(app, deps) {
  const { getRemotePin, operatorStreams, sendSse, verifyRemotePin } = deps;
  const tempRoot = path.join(os.tmpdir(), 'lumina-remote-media');
  try {
    fs.mkdirSync(tempRoot, { recursive: true });
  } catch {
    // ignore if already exists
  }

  const uploads = new Map();
  // Lightweight in-memory JPEG thumbnails synced from PC IndexedDB so phones can browse the full gallery
  const thumbnails = new Map();
  // On-demand full-resolution image cache relayed from PC IndexedDB for Mobile Studio & Themes
  const assets = new Map();
  const assetRequestCooldown = new Map();
  const fallbackPinFailures = new Map();
  const FALLBACK_PIN_WINDOW_MS = 5 * 60 * 1000;
  const FALLBACK_PIN_MAX_FAILURES = 15;

  const checkPin = (req, providedPin) => {
    if (typeof verifyRemotePin === 'function') {
      return verifyRemotePin(req, providedPin);
    }
    const key = String((req.socket && req.socket.remoteAddress) || 'unknown').replace(/^::ffff:/, '');
    const now = Date.now();
    const rec = fallbackPinFailures.get(key);
    if (rec && rec.resetAt > now && rec.count >= FALLBACK_PIN_MAX_FAILURES) {
      return { ok: false, rateLimited: true };
    }
    if (safeEqualString(providedPin, String(getRemotePin() || ''))) {
      fallbackPinFailures.delete(key);
      return { ok: true, rateLimited: false };
    }
    if (!rec || rec.resetAt <= now) {
      if (fallbackPinFailures.size >= 500) {
        const oldest = fallbackPinFailures.keys().next().value;
        if (oldest !== undefined) fallbackPinFailures.delete(oldest);
      }
      fallbackPinFailures.set(key, { count: 1, resetAt: now + FALLBACK_PIN_WINDOW_MS });
    } else {
      rec.count += 1;
    }
    return { ok: false, rateLimited: false };
  };

  const getTotalUploadBytes = () => {
    let total = 0;
    for (const entry of uploads.values()) total += entry.size || 0;
    return total;
  };

  const removeUpload = (id) => {
    const entry = uploads.get(id);
    if (!entry) return;
    uploads.delete(id);
    try {
      if (fs.existsSync(entry.filePath)) {
        fs.unlinkSync(entry.filePath);
      }
    } catch {
      // ignore cleanup failures
    }
  };

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [id, entry] of uploads.entries()) {
      if (now - entry.createdAt > MEDIA_TTL_MS) {
        removeUpload(id);
      }
    }
    for (const [id, ts] of assetRequestCooldown.entries()) {
      if (now - ts > 30 * 1000) {
        assetRequestCooldown.delete(id);
      }
    }
    for (const [key, rec] of fallbackPinFailures.entries()) {
      if (rec.resetAt <= now) {
        fallbackPinFailures.delete(key);
      }
    }
  }, 60 * 1000);
  if (typeof cleanupTimer.unref === 'function') cleanupTimer.unref();

  process.once('exit', () => {
    for (const id of Array.from(uploads.keys())) {
      removeUpload(id);
    }
  });

  const isAuthorizedOperatorOrPin = (req) => {
    const pin = String(
      (req.query && req.query.pin) ||
        (req.headers && req.headers['x-lumina-pin']) ||
        ''
    );
    if (pin && checkPin(req, pin).ok) {
      return true;
    }
    return isLoopbackAddress(req.socket && req.socket.remoteAddress);
  };

  // Stream raw image/video upload directly to temp disk (safe for large phone videos)
  app.post('/api/remote/media/upload', (req, res) => {
    const providedPin = String(
      (req.query && req.query.pin) ||
        (req.headers && req.headers['x-lumina-pin']) ||
        ''
    );
    const pinCheck = checkPin(req, providedPin);
    if (!pinCheck.ok) {
      res
        .status(pinCheck.rateLimited ? 429 : 401)
        .json({
          error: pinCheck.rateLimited
            ? 'Muitas tentativas de PIN. Aguarde alguns minutos.'
            : 'PIN inválido. Reconecte o celular ao painel.',
        });
      return;
    }

    const rawName = (req.query && req.query.fileName) || req.headers['x-file-name'] || 'midia';
    const fileName = sanitizeDisplayFileName(rawName);
    const contentType = req.headers['content-type'] || '';
    const resolved = resolveAllowedMediaType(contentType, fileName);
    if (!resolved) {
      res.status(415).json({ error: 'Formato não suportado. Envie uma imagem ou vídeo.' });
      return;
    }

    const rawTarget = String((req.query && req.query.target) || 'presentation');
    const target = rawTarget === 'background' ? 'background' : 'presentation';
    const autoProject = String((req.query && req.query.autoProject) || '') === '1';

    const contentLength = Number(req.headers['content-length'] || 0);
    if (contentLength > MAX_MEDIA_BYTES) {
      res.status(413).json({ error: 'Arquivo muito grande (limite de 250 MB).' });
      return;
    }
    while (uploads.size >= MAX_ACTIVE_UPLOADS) {
      const oldestId = uploads.keys().next().value;
      if (!oldestId) break;
      removeUpload(oldestId);
    }
    if (getTotalUploadBytes() + Math.max(0, contentLength) > MAX_TOTAL_MEDIA_BYTES) {
      res.status(507).json({ error: 'Fila de mídias temporárias cheia. Importe ou limpe os envios no PC.' });
      return;
    }

    const id = `rm-${crypto.randomUUID()}`;
    const tempFilePath = path.join(tempRoot, `${id}.bin`);
    const writeStream = fs.createWriteStream(tempFilePath);
    let receivedBytes = 0;
    let aborted = false;

    const fail = (status, message) => {
      if (aborted) return;
      aborted = true;
      try {
        writeStream.destroy();
      } catch {
        // ignore
      }
      try {
        if (fs.existsSync(tempFilePath)) fs.unlinkSync(tempFilePath);
      } catch {
        // ignore
      }
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      }
    };

    req.on('data', (chunk) => {
      if (aborted) return;
      receivedBytes += chunk.length;
      if (receivedBytes > MAX_MEDIA_BYTES) {
        fail(413, 'Arquivo muito grande (limite de 250 MB).');
        req.destroy();
        return;
      }
      if (!writeStream.write(chunk)) {
        req.pause();
      }
    });

    writeStream.on('drain', () => {
      if (!aborted) req.resume();
    });

    req.on('aborted', () => {
      fail(499, 'Envio cancelado.');
    });

    req.on('error', () => {
      fail(500, 'Falha na conexão durante o envio.');
    });

    writeStream.on('error', () => {
      fail(500, 'Erro ao salvar arquivo temporário no computador.');
    });

    req.on('end', () => {
      if (aborted) return;
      writeStream.end(() => {
        if (aborted) return;
        if (receivedBytes === 0) {
          fail(400, 'Arquivo vazio.');
          return;
        }

        const entry = {
          id,
          name: fileName,
          mimeType: resolved.mimeType,
          kind: resolved.kind,
          target,
          autoProject,
          size: receivedBytes,
          filePath: tempFilePath,
          createdAt: Date.now(),
        };
        uploads.set(id, entry);

        const payload = {
          id: entry.id,
          name: entry.name,
          mimeType: entry.mimeType,
          kind: entry.kind,
          target: entry.target,
          autoProject: entry.autoProject,
          size: entry.size,
          createdAt: entry.createdAt,
        };

        for (const op of operatorStreams) {
          sendSse(op, 'media_uploaded', payload);
        }

        res.json({
          ok: true,
          item: payload,
          operatorConnected: operatorStreams.size > 0,
        });
      });
    });
  });

  // Allow operator tab to catch up on any pending uploads after refresh
  app.get('/api/remote/media/pending', (req, res) => {
    if (!isAuthorizedOperatorOrPin(req)) {
      res.status(401).json({ error: 'Não autorizado.' });
      return;
    }
    const items = Array.from(uploads.values())
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((entry) => ({
        id: entry.id,
        name: entry.name,
        mimeType: entry.mimeType,
        kind: entry.kind,
        target: entry.target,
        autoProject: entry.autoProject,
        size: entry.size,
        createdAt: entry.createdAt,
      }));
    res.json({ items });
  });

  // Stream uploaded file bytes to the Operator browser/Electron renderer
  app.get('/api/remote/media/:id', (req, res) => {
    if (!isAuthorizedOperatorOrPin(req)) {
      res.status(401).json({ error: 'Não autorizado.' });
      return;
    }
    const id = String(req.params.id || '');
    const entry = uploads.get(id);
    if (!entry || !fs.existsSync(entry.filePath)) {
      res.status(404).json({ error: 'Mídia não encontrada ou já importada.' });
      return;
    }
    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Content-Length', String(entry.size));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const stream = fs.createReadStream(entry.filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).end();
      } else {
        res.destroy();
      }
    });
    res.on('close', () => {
      if (!res.writableEnded) {
        stream.destroy();
      }
    });
    stream.pipe(res);
  });

  // Operator acknowledges import and removes temp file from disk
  app.delete('/api/remote/media/:id', (req, res) => {
    if (!isAuthorizedOperatorOrPin(req)) {
      res.status(401).json({ error: 'Não autorizado.' });
      return;
    }
    removeUpload(String(req.params.id || ''));
    res.json({ ok: true });
  });

  // Upload a lightweight JPEG thumbnail from PC so connected phones can render real media previews
  app.post('/api/remote/media-thumb/:id', (req, res) => {
    if (!isAuthorizedOperatorOrPin(req)) {
      res.status(401).json({ error: 'Não autorizado.' });
      return;
    }
    const id = sanitizeThumbId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID inválido.' });
      return;
    }
    const body = req.body || {};
    const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
    const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Miniatura inválida.' });
      return;
    }
    const mimeType = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > MAX_THUMB_BYTES) {
      res.status(413).json({ error: 'Miniatura fora do limite permitido.' });
      return;
    }
    if (thumbnails.size >= MAX_THUMBS_CACHED && !thumbnails.has(id)) {
      const oldestKey = thumbnails.keys().next().value;
      if (oldestKey) thumbnails.delete(oldestKey);
    }
    thumbnails.set(id, { buffer, mimeType, updatedAt: Date.now() });
    res.json({ ok: true });
  });

  // Serve cached thumbnail to connected phones and operator preview
  app.get('/api/remote/media-thumb/:id', (req, res) => {
    if (!isAuthorizedOperatorOrPin(req)) {
      res.status(401).json({ error: 'Não autorizado.' });
      return;
    }
    const id = sanitizeThumbId(req.params.id);
    if (!id) {
      res.status(404).end();
      return;
    }
    const entry = thumbnails.get(id);
    if (!entry) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Content-Length', String(entry.buffer.length));
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(entry.buffer);
  });

  app.delete('/api/remote/media-thumb/:id', (req, res) => {
    if (!isAuthorizedOperatorOrPin(req)) {
      res.status(401).json({ error: 'Não autorizado.' });
      return;
    }
    const id = sanitizeThumbId(req.params.id);
    if (id) thumbnails.delete(id);
    res.json({ ok: true });
  });

  const getTotalAssetBytes = () => {
    let total = 0;
    for (const entry of assets.values()) total += entry.buffer.length;
    return total;
  };

  // Operator PC uploads full image bytes (from IndexedDB) into temporary LAN cache for Mobile Studio / Themes
  app.post('/api/remote/media-asset/:id', (req, res) => {
    if (!isLoopbackAddress(req.socket && req.socket.remoteAddress)) {
      res.status(403).json({ error: 'Apenas o computador principal pode publicar ativos locais.' });
      return;
    }
    const id = sanitizeThumbId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID inválido.' });
      return;
    }
    const contentType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const resolved = resolveAllowedMediaType(contentType, '');
    if (!resolved) {
      res.status(415).json({ error: 'Formato não suportado.' });
      return;
    }
    const chunks = [];
    let totalLen = 0;
    let failed = false;
    const abortUpload = () => {
      if (failed) return;
      failed = true;
      chunks.length = 0;
    };
    req.on('aborted', abortUpload);
    req.on('error', abortUpload);
    req.on('data', (chunk) => {
      if (failed) return;
      totalLen += chunk.length;
      if (totalLen > MAX_ASSET_BYTES) {
        failed = true;
        chunks.length = 0;
        res.status(413).json({ error: 'Ativo excede o limite de 12 MB.' });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (failed) return;
      if (totalLen === 0) {
        res.status(400).json({ error: 'Arquivo vazio.' });
        return;
      }
      const buffer = Buffer.concat(chunks, totalLen);
      chunks.length = 0;
      while (assets.size >= MAX_ASSETS_CACHED || (getTotalAssetBytes() + buffer.length > MAX_ASSET_CACHE_TOTAL && assets.size > 0)) {
        const oldestKey = assets.keys().next().value;
        if (!oldestKey) break;
        assets.delete(oldestKey);
      }
      assets.set(id, { buffer, mimeType: resolved.mimeType, updatedAt: Date.now() });
      assetRequestCooldown.delete(id);
      res.json({ ok: true, size: buffer.length });
    });
  });

  // Mobile phone fetches full image bytes; if not cached yet, notifies PC via SSE to push it immediately
  app.get('/api/remote/media-asset/:id', (req, res) => {
    if (!isAuthorizedOperatorOrPin(req)) {
      res.status(401).json({ error: 'Não autorizado.' });
      return;
    }
    const id = sanitizeThumbId(req.params.id);
    if (!id) {
      res.status(404).end();
      return;
    }
    const entry = assets.get(id);
    if (!entry) {
      const now = Date.now();
      const lastAsked = assetRequestCooldown.get(id) || 0;
      if (now - lastAsked > 1500) {
        if (assetRequestCooldown.size >= 500 && !assetRequestCooldown.has(id)) {
          const oldest = assetRequestCooldown.keys().next().value;
          if (oldest !== undefined) assetRequestCooldown.delete(oldest);
        }
        assetRequestCooldown.set(id, now);
        for (const op of operatorStreams) {
          sendSse(op, 'asset_requested', { id });
        }
      }
      res.status(202).json({ pending: true, id });
      return;
    }
    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Content-Length', String(entry.buffer.length));
    res.setHeader('Cache-Control', 'private, max-age=1800');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(entry.buffer);
  });

  app.delete('/api/remote/media-asset/:id', (req, res) => {
    if (!isAuthorizedOperatorOrPin(req)) {
      res.status(401).json({ error: 'Não autorizado.' });
      return;
    }
    const id = sanitizeThumbId(req.params.id);
    if (id) assets.delete(id);
    res.json({ ok: true });
  });
}

module.exports = { registerRemoteMediaRoutes };
