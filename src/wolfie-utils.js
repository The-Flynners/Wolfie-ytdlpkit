import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const DEFAULT_TEMP_DIR = path.join(os.tmpdir(), 'wolfie-ytdlpkit');

export function ensureDir(dirPath = DEFAULT_TEMP_DIR) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
  return dirPath;
}

export function removeFileSafe(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Abaikan jika file sudah terhapus atau terkunci OS
  }
}

export function generateTimestampId() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const datePart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const timePart = `${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
  const randPart = Math.floor(100 + Math.random() * 900);
  return `${datePart}_${timePart}_${randPart}`;
}

export function cleanupExpiredFiles(dirPath = DEFAULT_TEMP_DIR, ttlMs = 10 * 60 * 1000, extensions = ['.mp4', '.mp3', '.mov', '.mkv', '.webm']) {
  try {
    if (!fs.existsSync(dirPath)) return;
    const now = Date.now();
    for (const file of fs.readdirSync(dirPath)) {
      if (!extensions.some((ext) => file.endsWith(ext))) continue;
      const fullPath = path.join(dirPath, file);
      const stat = fs.statSync(fullPath);
      if (now - stat.mtimeMs > ttlMs) {
        removeFileSafe(fullPath);
      }
    }
  } catch {
    // Abaikan error permission / file sementara
  }
}

export async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;

  async function runner() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(Math.max(1, limit), items.length) }, () => runner());
  await Promise.all(workers);
  return results;
}