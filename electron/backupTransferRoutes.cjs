'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const SESSION_TTL_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ARCHIVE_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB
const MAX_FAILED_ATTEMPTS = 10;

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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

function sanitizeDownloadFileName(raw) {
  const clean = String(raw || 'lumina-backup.lumina.zip')
    .replace(/[^a-zA-Z0-9._-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 120);
  if (!clean.toLowerCase().endsWith('.zip') && !clean.toLowerCase().endsWith('.json')) {
    return `${clean}.lumina.zip`;
  }
  return clean;
}

function formatBytesText(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  const kb = n / 1024;
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

function renderTransferPageHtml({ sessionId, mode, fileName, fileSize, expiresAt, errorText }) {
  const isSend = mode === 'send';
  const safeId = escapeHtml(sessionId);
  const safeFileName = escapeHtml(fileName || 'lumina-backup.lumina.zip');
  const sizeLabel = fileSize > 0 ? escapeHtml(formatBytesText(fileSize)) : '';
  const expiresLabel = expiresAt
    ? escapeHtml(new Date(expiresAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }))
    : '';

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Lumina Worship — Transferência de Backup</title>
  <style>
    :root {
      color-scheme: dark light;
      --bg: #0b0f14;
      --card: #11161d;
      --border: #222b36;
      --text: #f3f6fa;
      --muted: #8a96a6;
      --accent: #2563eb;
      --accent-hover: #3b82f6;
      --ok: #10b981;
      --err: #ef4444;
    }
    @media (prefers-color-scheme: light) {
      :root {
        --bg: #f4f6fa;
        --card: #ffffff;
        --border: #d7e0eb;
        --text: #0f172a;
        --muted: #5a677a;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
    }
    .card {
      width: 100%;
      max-width: 460px;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 28px;
    }
    .brand {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.02em;
      color: var(--muted);
      margin-bottom: 12px;
    }
    .brand span { color: var(--accent); }
    h1 {
      font-size: 20px;
      margin: 0 0 8px 0;
      line-height: 1.3;
    }
    p {
      margin: 0 0 18px 0;
      font-size: 13px;
      line-height: 1.5;
      color: var(--muted);
    }
    .meta {
      font-size: 12px;
      color: var(--muted);
      border-top: 1px solid var(--border);
      border-bottom: 1px solid var(--border);
      padding: 10px 0;
      margin-bottom: 18px;
      font-variant-numeric: tabular-nums;
    }
    label {
      display: block;
      font-size: 12px;
      font-weight: 600;
      margin-bottom: 6px;
    }
    input[type="text"], input[type="file"] {
      width: 100%;
      padding: 11px 12px;
      border-radius: 10px;
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--text);
      font-size: 14px;
      margin-bottom: 14px;
    }
    input.code-input {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 20px;
      letter-spacing: 0.25em;
      text-align: center;
      font-weight: 700;
    }
    button {
      width: 100%;
      height: 44px;
      border: 0;
      border-radius: 10px;
      background: var(--accent);
      color: #ffffff;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    button:hover { background: var(--accent-hover); }
    button:disabled { opacity: 0.6; cursor: not-allowed; }
    .progress-wrap {
      margin-top: 14px;
      height: 8px;
      border-radius: 999px;
      background: var(--bg);
      border: 1px solid var(--border);
      overflow: hidden;
      display: none;
    }
    .progress-bar {
      height: 100%;
      width: 0%;
      background: var(--accent);
      transition: width 120ms linear;
    }
    .status {
      margin-top: 12px;
      font-size: 13px;
      font-weight: 500;
      min-height: 20px;
    }
    .status.ok { color: var(--ok); }
    .status.err { color: var(--err); }
  </style>
</head>
<body>
  <main class="card">
    <div class="brand">Lumina <span>Worship</span> · Transferência Wi-Fi</div>
    ${
      errorText
        ? `<h1>Link indisponível</h1><p>${escapeHtml(errorText)}</p>`
        : isSend
          ? `
      <h1>Baixar backup completo</h1>
      <p>Digite o código de 6 dígitos exibido no computador de origem para baixar o pacote direto para este computador.</p>
      <div class="meta">${safeFileName}${sizeLabel ? ` · ${sizeLabel}` : ''}${expiresLabel ? ` · Expira às ${expiresLabel}` : ''}</div>
      <label for="code">Código de 6 dígitos</label>
      <input id="code" class="code-input" type="text" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code" />
      <button id="actionBtn" type="button">Baixar arquivo de backup</button>
      <div id="status" class="status"></div>
      <script>
        (function() {
          var sessionId = ${JSON.stringify(safeId)};
          var btn = document.getElementById('actionBtn');
          var codeInput = document.getElementById('code');
          var statusEl = document.getElementById('status');
          btn.addEventListener('click', function() {
            var code = (codeInput.value || '').replace(/\\D/g, '');
            if (code.length !== 6) {
              statusEl.className = 'status err';
              statusEl.textContent = 'Informe os 6 dígitos do código.';
              return;
            }
            statusEl.className = 'status';
            statusEl.textContent = 'Verificando código...';
            btn.disabled = true;
            var url = '/api/backup/session/' + encodeURIComponent(sessionId) + '/download?code=' + encodeURIComponent(code);
            fetch(url, { method: 'HEAD' }).then(function(resp) {
              if (!resp.ok) {
                throw new Error(resp.status === 403 ? 'Código incorreto.' : 'Sessão expirada ou arquivo ainda não pronto.');
              }
              statusEl.className = 'status ok';
              statusEl.textContent = 'Download iniciado! Depois importe o arquivo em Configurações → Backup.';
              window.location.href = url;
            }).catch(function(err) {
              statusEl.className = 'status err';
              statusEl.textContent = err.message || 'Não foi possível iniciar o download.';
            }).finally(function() {
              btn.disabled = false;
            });
          });
        })();
      </script>
      `
          : `
      <h1>Enviar backup para este computador</h1>
      <p>Informe o código de 6 dígitos exibido no Lumina de destino e selecione o arquivo <strong>.lumina.zip</strong> (ou <strong>.json</strong> antigo).</p>
      <div class="meta">Recebimento ativo${expiresLabel ? ` · Expira às ${expiresLabel}` : ''}</div>
      <label for="code">Código de 6 dígitos</label>
      <input id="code" class="code-input" type="text" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code" />
      <label for="file">Arquivo de backup (.lumina.zip ou .json)</label>
      <input id="file" type="file" accept=".zip,.json" />
      <button id="actionBtn" type="button">Enviar pela rede Wi-Fi</button>
      <div id="progressWrap" class="progress-wrap"><div id="progressBar" class="progress-bar"></div></div>
      <div id="status" class="status"></div>
      <script>
        (function() {
          var sessionId = ${JSON.stringify(safeId)};
          var btn = document.getElementById('actionBtn');
          var codeInput = document.getElementById('code');
          var fileInput = document.getElementById('file');
          var progressWrap = document.getElementById('progressWrap');
          var progressBar = document.getElementById('progressBar');
          var statusEl = document.getElementById('status');
          btn.addEventListener('click', function() {
            var code = (codeInput.value || '').replace(/\\D/g, '');
            var file = fileInput.files && fileInput.files[0];
            if (code.length !== 6) {
              statusEl.className = 'status err';
              statusEl.textContent = 'Informe os 6 dígitos do código.';
              return;
            }
            if (!file) {
              statusEl.className = 'status err';
              statusEl.textContent = 'Selecione o arquivo de backup.';
              return;
            }
            btn.disabled = true;
            progressWrap.style.display = 'block';
            progressBar.style.width = '0%';
            statusEl.className = 'status';
            statusEl.textContent = 'Enviando pela rede Wi-Fi...';
            var xhr = new XMLHttpRequest();
            xhr.open('POST', '/api/backup/session/' + encodeURIComponent(sessionId) + '/upload?code=' + encodeURIComponent(code) + '&fileName=' + encodeURIComponent(file.name));
            xhr.setRequestHeader('Content-Type', 'application/octet-stream');
            xhr.upload.onprogress = function(e) {
              if (e.lengthComputable && e.total > 0) {
                var pct = Math.round((e.loaded / e.total) * 100);
                progressBar.style.width = pct + '%';
                statusEl.textContent = 'Enviando: ' + pct + '%';
              }
            };
            xhr.onload = function() {
              if (xhr.status >= 200 && xhr.status < 300) {
                progressBar.style.width = '100%';
                statusEl.className = 'status ok';
                statusEl.textContent = 'Backup enviado! Confira a tela do Lumina no computador de destino.';
              } else {
                var msg = 'Falha no envio.';
                try {
                  var parsed = JSON.parse(xhr.responseText);
                  if (parsed && parsed.error) msg = parsed.error;
                } catch (_) {}
                statusEl.className = 'status err';
                statusEl.textContent = msg;
                btn.disabled = false;
              }
            };
            xhr.onerror = function() {
              statusEl.className = 'status err';
              statusEl.textContent = 'Erro de conexão na rede local.';
              btn.disabled = false;
            };
            xhr.send(file);
          });
        })();
      </script>
      `
    }
  </main>
</body>
</html>`;
}

function registerBackupTransferRoutes(app, deps) {
  const { getPort, getLanUrls, operatorStreams, sendSse } = deps;

  const backupTempDir = path.resolve(os.tmpdir(), 'lumina-backup-transfer');
  try {
    fs.mkdirSync(backupTempDir, { recursive: true });
  } catch {
    // will retry on write
  }

  /** @type {Map<string, any>} */
  const sessions = new Map();

  function safeTempFilePath(sessionId) {
    const cleanId = String(sessionId || '').replace(/[^a-f0-9]/gi, '');
    if (cleanId.length < 16) return null;
    const resolved = path.resolve(backupTempDir, `${cleanId}.lumina.zip`);
    if (!resolved.startsWith(backupTempDir + path.sep)) return null;
    return resolved;
  }

  function removeFileSilently(filePath) {
    if (!filePath) return;
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
      // ignore cleanup error
    }
  }

  function emitBackupEvent(eventName, payload) {
    for (const op of operatorStreams) {
      try {
        sendSse(op, eventName, payload);
      } catch {
        // ignore closed stream
      }
    }
  }

  function serializePublicStatus(session) {
    return {
      sessionId: session.sessionId,
      mode: session.mode,
      status: session.status,
      fileName: session.fileName,
      fileSize: session.fileSize,
      downloadCount: session.downloadCount,
      expiresAt: session.expiresAt,
      receivedBytes: session.receivedBytes,
    };
  }

  function destroySession(sessionId, reason) {
    const session = sessions.get(sessionId);
    if (!session) return;
    removeFileSilently(session.filePath);
    sessions.delete(sessionId);
    emitBackupEvent('backup_status', {
      sessionId,
      status: reason || 'closed',
      mode: session.mode,
    });
  }

  function getActiveSession(sessionId) {
    const session = sessions.get(sessionId);
    if (!session) return null;
    if (Date.now() > session.expiresAt) {
      destroySession(sessionId, 'expired');
      return null;
    }
    return session;
  }

  function verifyCodeOrHost(session, req) {
    const hostToken = String(req.headers['x-host-token'] || req.query.hostToken || '').trim();
    if (hostToken && safeEqualString(hostToken, session.hostToken)) {
      return { ok: true, isHost: true };
    }
    const providedCode = String(req.headers['x-backup-code'] || req.query.code || '')
      .replace(/\D/g, '')
      .slice(0, 6);
    if (providedCode.length === 6 && safeEqualString(providedCode, session.code)) {
      return { ok: true, isHost: false };
    }
    session.failedAttempts = (session.failedAttempts || 0) + 1;
    if (session.failedAttempts >= MAX_FAILED_ATTEMPTS) {
      destroySession(session.sessionId, 'locked');
    }
    return { ok: false, isHost: false };
  }

  // Sweep expired sessions every 60 seconds
  const sweepTimer = setInterval(() => {
    const now = Date.now();
    for (const [id, session] of sessions.entries()) {
      if (now > session.expiresAt) {
        destroySession(id, 'expired');
      }
    }
  }, 60 * 1000);
  if (typeof sweepTimer.unref === 'function') {
    sweepTimer.unref();
  }

  const cleanupAll = () => {
    for (const id of Array.from(sessions.keys())) {
      destroySession(id, 'closed');
    }
  };
  process.once('exit', cleanupAll);

  // Create a new send or receive session (restricted to local host PC)
  app.post('/api/backup/session', (req, res) => {
    if (!isLoopbackAddress(req.socket && req.socket.remoteAddress)) {
      res.status(403).json({ error: 'Apenas o computador local pode iniciar sessões de backup.' });
      return;
    }
    const mode = req.body && req.body.mode === 'receive' ? 'receive' : 'send';
    const rawFileName =
      req.body && typeof req.body.fileName === 'string'
        ? req.body.fileName
        : 'lumina-backup.lumina.zip';

    // Limit concurrent open sessions to prevent temp disk exhaustion
    if (sessions.size >= 4) {
      const oldestKey = sessions.keys().next().value;
      if (oldestKey) destroySession(oldestKey, 'replaced');
    }

    const sessionId = crypto.randomBytes(16).toString('hex');
    const hostToken = crypto.randomBytes(24).toString('hex');
    const code = String(crypto.randomInt(100000, 1000000));
    const filePath = safeTempFilePath(sessionId);
    if (!filePath) {
      res.status(500).json({ error: 'Falha ao inicializar armazenamento temporário.' });
      return;
    }

    const now = Date.now();
    const expiresAt = now + SESSION_TTL_MS;
    const session = {
      sessionId,
      hostToken,
      code,
      mode,
      status: mode === 'receive' ? 'waiting_upload' : 'waiting_file',
      fileName: sanitizeDownloadFileName(rawFileName),
      fileSize: 0,
      receivedBytes: 0,
      downloadCount: 0,
      failedAttempts: 0,
      filePath,
      createdAt: now,
      expiresAt,
    };
    sessions.set(sessionId, session);

    const port = getPort();
    const lanUrls = getLanUrls(port, 'http').map((base) => `${base}/backup-transfer/${sessionId}`);

    res.json({
      sessionId,
      hostToken,
      mode,
      code,
      expiresAt,
      fileName: session.fileName,
      maxBytes: MAX_ARCHIVE_BYTES,
      transferUrlPath: `/backup-transfer/${sessionId}`,
      lanUrls,
    });
  });

  // Poll session status (host only)
  app.get('/api/backup/session/:sessionId/status', (req, res) => {
    const session = getActiveSession(String(req.params.sessionId || ''));
    if (!session) {
      res.status(404).json({ error: 'Sessão não encontrada ou expirada.' });
      return;
    }
    const hostToken = String(req.headers['x-host-token'] || req.query.hostToken || '').trim();
    if (!hostToken || !safeEqualString(hostToken, session.hostToken)) {
      res.status(403).json({ error: 'Acesso negado.' });
      return;
    }
    res.json(serializePublicStatus(session));
  });

  // Cancel and delete session (host only)
  app.delete('/api/backup/session/:sessionId', (req, res) => {
    const sessionId = String(req.params.sessionId || '');
    const session = sessions.get(sessionId);
    if (!session) {
      res.json({ ok: true });
      return;
    }
    const hostToken = String(req.headers['x-host-token'] || req.query.hostToken || '').trim();
    if (!hostToken || !safeEqualString(hostToken, session.hostToken)) {
      res.status(403).json({ error: 'Token inválido.' });
      return;
    }
    destroySession(sessionId, 'cancelled');
    res.json({ ok: true });
  });

  // Stream binary backup upload directly to temp disk
  app.post('/api/backup/session/:sessionId/upload', (req, res) => {
    const session = getActiveSession(String(req.params.sessionId || ''));
    if (!session) {
      res.status(404).json({ error: 'Sessão não encontrada ou expirada.' });
      return;
    }
    const auth = verifyCodeOrHost(session, req);
    if (!auth.ok) {
      res.status(403).json({ error: 'Código de transferência incorreto.' });
      return;
    }
    if (session.mode !== 'receive' && !auth.isHost) {
      res.status(403).json({ error: 'Esta sessão permite apenas download do backup.' });
      return;
    }

    const contentLenHeader = Number(req.headers['content-length'] || 0);
    if (contentLenHeader > MAX_ARCHIVE_BYTES) {
      res.status(413).json({ error: 'O pacote excede o limite máximo de 2 GB.' });
      return;
    }

    if (typeof req.query.fileName === 'string' && req.query.fileName.trim()) {
      session.fileName = sanitizeDownloadFileName(req.query.fileName);
    }

    try {
      fs.mkdirSync(backupTempDir, { recursive: true });
    } catch {
      res.status(500).json({ error: 'Não foi possível criar diretório temporário.' });
      return;
    }

    removeFileSilently(session.filePath);
    const writeStream = fs.createWriteStream(session.filePath, { flags: 'w' });
    let totalBytes = 0;
    let aborted = false;
    session.status = 'uploading';
    session.receivedBytes = 0;
    emitBackupEvent('backup_status', serializePublicStatus(session));

    const failUpload = (statusCode, message) => {
      if (aborted) return;
      aborted = true;
      req.unpipe(writeStream);
      writeStream.destroy();
      removeFileSilently(session.filePath);
      session.status = 'error';
      emitBackupEvent('backup_status', { ...serializePublicStatus(session), error: message });
      if (!res.headersSent) {
        res.status(statusCode).json({ error: message });
      }
    };

    req.on('data', (chunk) => {
      if (aborted) return;
      totalBytes += chunk.length;
      session.receivedBytes = totalBytes;
      if (totalBytes > MAX_ARCHIVE_BYTES) {
        failUpload(413, 'O pacote excede o limite máximo de 2 GB.');
      }
    });

    req.on('aborted', () => failUpload(499, 'Upload interrompido.'));
    req.on('error', () => failUpload(500, 'Erro ao ler o arquivo enviado.'));
    writeStream.on('error', () => failUpload(500, 'Erro ao gravar arquivo temporário.'));

    writeStream.on('finish', () => {
      if (aborted) return;
      if (totalBytes === 0) {
        failUpload(400, 'O arquivo enviado está vazio.');
        return;
      }
      session.fileSize = totalBytes;
      session.receivedBytes = totalBytes;
      session.status = 'ready';
      emitBackupEvent('backup_status', serializePublicStatus(session));
      if (session.mode === 'receive') {
        emitBackupEvent('backup_received', serializePublicStatus(session));
      }
      res.json({ ok: true, ...serializePublicStatus(session) });
    });

    req.pipe(writeStream);
  });

  // HEAD check for browser download verification before starting transfer
  app.head('/api/backup/session/:sessionId/download', (req, res) => {
    const session = getActiveSession(String(req.params.sessionId || ''));
    if (!session) {
      res.status(404).end();
      return;
    }
    const auth = verifyCodeOrHost(session, req);
    if (!auth.ok) {
      res.status(403).end();
      return;
    }
    if (session.status !== 'ready' || !fs.existsSync(session.filePath)) {
      res.status(409).end();
      return;
    }
    res.setHeader('Content-Length', String(session.fileSize));
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).end();
  });

  // Stream binary backup download straight from temp disk
  app.get('/api/backup/session/:sessionId/download', (req, res) => {
    const session = getActiveSession(String(req.params.sessionId || ''));
    if (!session) {
      res.status(404).json({ error: 'Sessão não encontrada ou expirada.' });
      return;
    }
    const auth = verifyCodeOrHost(session, req);
    if (!auth.ok) {
      res.status(403).json({ error: 'Código de transferência incorreto.' });
      return;
    }
    if (session.status !== 'ready' || !fs.existsSync(session.filePath)) {
      res.status(409).json({ error: 'O arquivo ainda não está disponível para download.' });
      return;
    }

    const stat = fs.statSync(session.filePath);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Length', String(stat.size));
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${sanitizeDownloadFileName(session.fileName)}"`
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const stream = fs.createReadStream(session.filePath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({ error: 'Falha ao ler arquivo temporário.' });
      } else {
        res.destroy();
      }
    });
    res.on('close', () => {
      if (!res.writableEnded) {
        stream.destroy();
      }
    });
    res.on('finish', () => {
      if (!auth.isHost) {
        session.downloadCount = (session.downloadCount || 0) + 1;
        emitBackupEvent('backup_status', serializePublicStatus(session));
      }
    });
    stream.pipe(res);
  });

  // Standalone offline-ready HTML page for the second computer on LAN Wi-Fi
  app.get('/backup-transfer/:sessionId', (req, res) => {
    const sessionId = String(req.params.sessionId || '');
    const session = getActiveSession(sessionId);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    );
    if (!session) {
      res
        .status(404)
        .send(
          renderTransferPageHtml({
            sessionId: '',
            mode: 'send',
            fileName: '',
            fileSize: 0,
            expiresAt: 0,
            errorText:
              'Este link de transferência expirou ou foi encerrado pelo computador de origem. Gere um novo link nas Configurações do Lumina.',
          })
        );
      return;
    }
    res.send(
      renderTransferPageHtml({
        sessionId: session.sessionId,
        mode: session.mode,
        fileName: session.fileName,
        fileSize: session.fileSize,
        expiresAt: session.expiresAt,
      })
    );
  });
}

module.exports = { registerBackupTransferRoutes };
