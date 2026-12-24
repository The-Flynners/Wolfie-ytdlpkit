import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getInfo, downloadAudio, downloadVideo } from './src/wolfie-core.js';
import { formatDuration } from './src/wolfie-metadata.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const WEB_INDEX = path.join(__dirname, 'web', 'index.html');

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

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'GET' && reqUrl.pathname === '/') {
    if (!fs.existsSync(WEB_INDEX)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('web/index.html not found.');
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return fs.createReadStream(WEB_INDEX).pipe(res);
  }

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

  if (req.method === 'POST' && reqUrl.pathname === '/api/download') {
    try {
      const { url, mode = 'mp4', maxHeight = 1080, quality = '0' } = await readJsonBody(req);
      if (!url) return sendJson(res, 400, { error: 'URL is required.' });

      let result;
      let mimeType = 'video/mp4';
      let downloadName = 'video.mp4';

      if (mode === 'mp3') {
        result = await downloadAudio(url, { quality: String(quality) });
        mimeType = 'audio/mpeg';
        downloadName = result.fileName || 'audio.mp3';
      } else {
        const isRaw = mode === 'raw';
        result = await downloadVideo(url, {
          preferRawMaster: isRaw,
          maxHeight: Number(maxHeight) || 1080,
          autoCleanupMs: 0
        });
        downloadName = `${result.title.replace(/[/\\?%*:|"<>]/g, '')}${isRaw ? '_RAW' : ''}.mp4`;
      }

      const stat = fs.statSync(result.filePath);
      res.writeHead(200, {
        'Content-Type': mimeType,
        'Content-Length': stat.size,
        'Content-Disposition': `attachment; filename="${encodeURIComponent(downloadName)}"`
      });

      const stream = fs.createReadStream(result.filePath);
      stream.pipe(res);
      stream.on('close', () => {
        if (typeof result.cleanup === 'function') result.cleanup();
      });
      return;
    } catch (err) {
      return sendJson(res, 500, { error: err.message || 'Failed to download media.' });
    }
  }

  sendJson(res, 404, { error: 'Endpoint not found.' });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n⌬ Wolfie-ytdlpkit ⌬ Web UI running at: http://localhost:${PORT}\n`);
});