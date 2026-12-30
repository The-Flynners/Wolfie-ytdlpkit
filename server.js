import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  getInfo,
  searchYouTube,
  downloadAudio,
  downloadAudioBatch,
  downloadVideo
} from './src/wolfie-core.js';
import { formatDuration } from './src/wolfie-metadata.js';
import { removeFileSafe } from './src/wolfie-utils.js';

// Keep running safely inside tmux even if SSH disconnects
process.on('SIGHUP', () => {});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';
const WEB_INDEX = path.join(__dirname, 'web', 'index.html');
const WEB_SEARCH = path.join(__dirname, 'web', 'search.html');
const TOKEN_TTL_MS = 10 * 60 * 1000;

const downloadStore = new Map();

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
  return String(name || 'media').replace(/[/\\?%*:|"<>]/g, '').trim() || 'media';
}

function registerDownloadToken(filePath, fileName, mimeType) {
  const token = crypto.randomBytes(16).toString('hex');
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const stat = fs.statSync(filePath);

  downloadStore.set(token, {
    filePath,
    fileName,
    mimeType,
    size: stat.size,
    expiresAt
  });

  return {
    token,
    downloadUrl: `/api/download/${token}`,
    fileName,
    sizeBytes: stat.size,
    expiresAt,
    ttlSeconds: Math.floor(TOKEN_TTL_MS / 1000)
  };
}

function applySearchFilters(results, filterList = []) {
  if (!filterList.length) return results;
  return results.filter((item) => {
    const title = String(item.title || '').toLowerCase();
    const author = String(item.author?.name || '').toLowerCase();
    const combined = `${title} ${author}`;

    if (filterList.includes('official') && !combined.includes('official')) return false;
    if (filterList.includes('vevo') && !author.includes('vevo')) return false;
    if (filterList.includes('topic') && !author.includes('- topic')) return false;
    if (filterList.includes('lyrics') && !title.includes('lyric') && !title.includes('lirik')) return false;
    if (filterList.includes('noShorts') && item.durationSec > 0 && item.durationSec <= 65) return false;

    return true;
  });
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  // Serve Main Downloader UI
  if (req.method === 'GET' && reqUrl.pathname === '/') {
    if (!fs.existsSync(WEB_INDEX)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('web/index.html not found.');
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return fs.createReadStream(WEB_INDEX).pipe(res);
  }

  // Serve Search & Batch UI
  if (req.method === 'GET' && reqUrl.pathname === '/search') {
    if (!fs.existsSync(WEB_SEARCH)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('web/search.html not found.');
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return fs.createReadStream(WEB_SEARCH).pipe(res);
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

  // Search with optional filters
  if (req.method === 'GET' && reqUrl.pathname === '/api/search') {
    const q = reqUrl.searchParams.get('q')?.trim();
    const limit = Math.min(20, Math.max(1, Number(reqUrl.searchParams.get('limit') || 10)));
    const rawFilters = reqUrl.searchParams.get('filters') || '';
    const filters = rawFilters.split(',').map((f) => f.trim()).filter(Boolean);

    if (!q) return sendJson(res, 400, { error: 'Please enter a search query.' });

    try {
      const rawResults = await searchYouTube(q, filters.length ? Math.min(25, limit * 2) : limit);
      const filtered = applySearchFilters(rawResults, filters).slice(0, limit);
      return sendJson(res, 200, { query: q, filters, count: filtered.length, results: filtered });
    } catch (err) {
      return sendJson(res, 500, { error: err.message || 'Search failed.' });
    }
  }

  // Single Download
  if (req.method === 'POST' && reqUrl.pathname === '/api/download') {
    try {
      const { url, mode = 'mp4', maxHeight = 1080, quality = '0', noAudio = false } = await readJsonBody(req);
      if (!url) return sendJson(res, 400, { error: 'URL is required.' });

      let result;
      let mimeType = 'video/mp4';
      let downloadName = 'video.mp4';

      if (mode === 'mp3') {
        result = await downloadAudio(url, { quality: String(quality), autoCleanupMs: TOKEN_TTL_MS });
        mimeType = 'audio/mpeg';
        downloadName = sanitizeHeaderFilename(result.fileName || 'audio.mp3');
      } else {
        const isRaw = mode === 'raw';
        result = await downloadVideo(url, {
          preferRawMaster: isRaw,
          noAudio: Boolean(noAudio),
          maxHeight: Number(maxHeight) || 1080,
          autoCleanupMs: TOKEN_TTL_MS
        });
        const tag = noAudio ? '_NOAUDIO' : `_${maxHeight}p`;
        downloadName = `${sanitizeHeaderFilename(result.title)}${tag}.mp4`;
      }

      return sendJson(res, 200, registerDownloadToken(result.filePath, downloadName, mimeType));
    } catch (err) {
      return sendJson(res, 500, { error: err.message || 'Failed to prepare media download.' });
    }
  }

  // Batch Audio Download (up to 10 items)
  if (req.method === 'POST' && reqUrl.pathname === '/api/batch') {
    try {
      const { items = [], quality = '0' } = await readJsonBody(req);
      const cleanItems = (Array.isArray(items) ? items : []).map((s) => String(s || '').trim()).filter(Boolean).slice(0, 10);
      if (!cleanItems.length) return sendJson(res, 400, { error: 'Please provide at least one URL or title.' });

      const { ready, failed } = await downloadAudioBatch(cleanItems, {
        concurrency: 2,
        maxItems: 10,
        quality: String(quality),
        autoCleanupMs: TOKEN_TTL_MS
      });

      const downloads = ready.map((track) =>
        registerDownloadToken(track.filePath, sanitizeHeaderFilename(track.fileName || 'audio.mp3'), 'audio/mpeg')
      );

      return sendJson(res, 200, { downloads, failed });
    } catch (err) {
      return sendJson(res, 500, { error: err.message || 'Batch download failed.' });
    }
  }

  // Stream file via token
  if (req.method === 'GET' && reqUrl.pathname.startsWith('/api/download/')) {
    const token = reqUrl.pathname.slice('/api/download/'.length).trim();
    const entry = downloadStore.get(token);

    if (!entry) return sendJson(res, 404, { error: 'Download link expired or not found.' });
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
    fs.createReadStream(entry.filePath).pipe(res);
    return;
  }

  sendJson(res, 404, { error: 'Endpoint not found.' });
});

server.listen(PORT, HOST, () => {
  console.log(`\n⌬ Wolfie-ytdlpkit ⌬ Web UI running at: http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}\n`);
});