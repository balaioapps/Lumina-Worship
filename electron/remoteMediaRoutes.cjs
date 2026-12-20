'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const MEDIA_TTL_MS = 15 * 60 * 1000; // 15 minutes
const MAX_MEDIA_BYTES = 250 * 1024 * 1024; // 250 MB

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
  return (
    s === '127.0.0.1' ||
    s === '::1' ||
    s === '::ffff:127.0.0.1'
  );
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

function resolveAllowedMediaType(rawMime, rawName) {
  const normalizedMime = String(rawMime || '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  const ext = path.extname(String(rawName || '')).toLowerCase();

  if (BLOCKED_MIMES.has(normalizedMime)) return null;

  let mimeType = '';
  if (normalizedMime.startsWith('image/') || normalizedMime.startsWith('video/')) {
    mimeType = normalizedMime;
  } else if (EXT_MIME_MAP[ext]) {
    mimeType = EXT_MIME_MAP[ext];
  }

  if (!mimeType || BLOCKED_MIMES.has(mimeType)) return null;
  const kind = mimeType.startsWith('video/') ? 'video' : 'image';
  return { mimeType, kind };
}

function registerRemoteMediaRoutes(app, deps) {
  const { getRemotePin, operatorStreams, sendSse } = deps;
  const tempRoot = path.join(os.tmpdir(), 'lumina-remote-media');
  try {
    fs.mkdirSync(tempRoot, { recursive: true });
  } catch {
    // ignore if already exists
  }

  const uploads = new Map();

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
  }, 60 * 1000);
  if (typeof cleanupTimer.unref === 'function') cleanupTimer.unref();

  const isAuthorizedOperatorOrPin = (req) => {
    if (isLoopbackAddress(req.socket && req.socket.remoteAddress)) return true;
    const pin = String(
      (req.query && req.query.pin) ||
        (req.headers && req.headers['x-lumina-pin']) ||
        ''
    );
    return safeEqualString(pin, String(getRemotePin() || ''));
  };

  // Stream raw image/video upload directly to temp disk (safe for large phone videos)
  app.post('/api/remote/media/upload', (req, res) => {
    const providedPin = String(
      (req.query && req.query.pin) ||
        (req.headers && req.headers['x-lumina-pin']) ||
        ''
    );
    if (!safeEqualString(providedPin, String(getRemotePin() || ''))) {
      res.status(401).json({ error: 'PIN inválido. Reconecte o celular ao painel.' });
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
    const stream = fs.createReadStream(entry.filePath);
    stream.on('error', () => {
      if (!res.headersSent) res.status(500).end();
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
}

module.exports = { registerRemoteMediaRoutes };
