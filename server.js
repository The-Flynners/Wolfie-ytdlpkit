import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { getInfo, downloadAudio, downloadVideo } from './src/wolfie-core.js';
import { formatDuration } from './src/wolfie-metadata.js';
import { removeFileSafe } from './src/wolfie-utils.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const WEB_INDEX = path.join(__dirname, 'web', 'index.html');
const TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes

// In-memory store for temporary download tokens
const downloadStore = new Map();

// Auto-cleanup expired tokens and files every 1 minute
setInterval(() => {
  const now = Date.now();
  for (const [token, entry] of downloadStore.entries()) {
    if (now >= entry.expiresAt) {
      removeFileSafe(entry.filePath);
      downloadStore.delete(token);
    }
  }
}, 60_000).unref();

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 64) reject(new Error('Payload too large.'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON format.'));
      }
    });
    req.on('error', reject);
  });
}

function sanitizeHeaderFilename(name) {
  return String(name || 'media')
    .replace(/[/\\?%*:|"<>]/g, '')
    .trim() || 'media';
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  // Serve Web UI
  if (req.method === 'GET' && reqUrl.pathname === '/') {
    if (!fs.existsSync(WEB_INDEX)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('web/index.html not found.');
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return fs.createReadStream(WEB_INDEX).pipe(res);
  }

  // Fetch video info
  if (req.method === 'GET' && reqUrl.pathname === '/api/info') {
    const target = reqUrl.searchParams.get('url')?.trim();
    if (!target) return sendJson(res, 400, { error: 'Please provide a video URL or title.' });

    try {
      const info = await getInfo(target);
      return sendJson(res, 200, {
        ...info,
        durationText: formatDuration(info.durationSec)
      });
    } catch (err) {
      return sendJson(res, 500, { error: err.message || 'Failed to fetch video info.' });
    }
  }

  // Step 1: Prepare file & return a 10-minute TTL download token
  if (req.method === 'POST' && reqUrl.pathname === '/api/download') {
    try {
      const { url, mode = 'mp4', maxHeight = 1080, quality = '0' } = await readJsonBody(req);
      if (!url) return sendJson(res, 400, { error: 'URL is required.' });

      let result;
      let mimeType = 'video/mp4';
      let downloadName = 'video.mp4';

      if (mode === 'mp3') {
        result = await downloadAudio(url, {
          quality: String(quality),
          autoCleanupMs: TOKEN_TTL_MS
        });
        mimeType = 'audio/mpeg';
        downloadName = sanitizeHeaderFilename(result.fileName || 'audio.mp3');
      } else {
        const isRaw = mode === 'raw';
        result = await downloadVideo(url, {
          preferRawMaster: isRaw,
          maxHeight: Number(maxHeight) || 1080,
          autoCleanupMs: TOKEN_TTL_MS
        });
        downloadName = `${sanitizeHeaderFilename(result.title)}${isRaw ? '_RAW' : ''}.mp4`;
      }

      const token = crypto.randomBytes(16).toString('hex');
      const expiresAt = Date.now() + TOKEN_TTL_MS;
      const stat = fs.statSync(result.filePath);

      downloadStore.set(token, {
        filePath: result.filePath,
        fileName: downloadName,
        mimeType,
        size: stat.size,
        expiresAt
      });

      return sendJson(res, 200, {
        token,
        downloadUrl: `/api/download/${token}`,
        fileName: downloadName,
        sizeBytes: stat.size,
        expiresAt,
        ttlSeconds: Math.floor(TOKEN_TTL_MS / 1000)
      });
    } catch (err) {
      return sendJson(res, 500, { error: err.message || 'Failed to prepare media download.' });
    }
  }

  // Step 2: Trigger browser "Save As" pop-up download via token
  if (req.method === 'GET' && reqUrl.pathname.startsWith('/api/download/')) {
    const token = reqUrl.pathname.slice('/api/download/'.length).trim();
    const entry = downloadStore.get(token);

    if (!entry) {
      return sendJson(res, 404, { error: 'Download link expired or not found.' });
    }

    if (Date.now() >= entry.expiresAt || !fs.existsSync(entry.filePath)) {
      removeFileSafe(entry.filePath);
      downloadStore.delete(token);
      return sendJson(res, 410, { error: 'Download link has expired.' });
    }

    const encodedName = encodeURIComponent(entry.fileName);
    res.writeHead(200, {
      'Content-Type': entry.mimeType || 'application/octet-stream',
      'Content-Length': entry.size,
      'Content-Disposition': `attachment; filename="${encodedName}"; filename*=UTF-8''${encodedName}`,
      'Cache-Control': 'no-store'
    });

    const stream = fs.createReadStream(entry.filePath);
    stream.pipe(res);
    return;
  }

  sendJson(res, 404, { error: 'Endpoint not found.' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n⌬ Wolfie-ytdlpkit ⌬ Web UI running at: http://localhost:${PORT}\n`);
});