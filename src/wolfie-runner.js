import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { requireBinaries } from './wolfie-detect.js';

const execFileAsync = promisify(execFile);

export async function runYtDlp(args, options = {}) {
  const {
    timeout = 120_000,
    maxBuffer = 15 * 1024 * 1024,
    needFfmpeg = false,
    localBinDir = null
  } = options;

  const { ytdlp, ffmpeg } = await requireBinaries({ needFfmpeg, localBinDir });

  // Jika ffmpeg ditemukan di folder lokal (portable Windows), arahkan yt-dlp ke sana
  const finalArgs = [...args];
  if (ffmpeg && needFfmpeg && !finalArgs.includes('--ffmpeg-location')) {
    finalArgs.unshift('--ffmpeg-location', ffmpeg);
  }

  return execFileAsync(ytdlp, finalArgs, { timeout, maxBuffer });
}

export async function runFfprobe(args, options = {}) {
  const {
    timeout = 30_000,
    maxBuffer = 5 * 1024 * 1024,
    localBinDir = null
  } = options;

  const { ffprobe } = await requireBinaries({ needFfprobe: true, localBinDir });
  return execFileAsync(ffprobe, args, { timeout, maxBuffer });
}