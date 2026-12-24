import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';

const execFileAsync = promisify(execFile);
const isWindows = process.platform === 'win32';

async function findBinary(name, fallbackDirs = []) {
  const exeName = isWindows && !name.endsWith('.exe') ? `${name}.exe` : name;

  for (const dir of fallbackDirs) {
    const localPath = path.join(dir, exeName);
    if (fs.existsSync(localPath)) {
      return localPath;
    }
  }

  try {
    const lookupCmd = isWindows ? 'where' : 'which';
    const { stdout } = await execFileAsync(lookupCmd, [exeName], { timeout: 5_000 });
    const firstMatch = stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find(Boolean);

    if (firstMatch) return firstMatch;
  } catch {}

  return null;
}

export async function detectBinaries({ localBinDir = null } = {}) {
  const dirs = [
    localBinDir,
    path.resolve(process.cwd(), 'bin')
  ].filter(Boolean);

  const [ytdlp, ffmpeg, ffprobe] = await Promise.all([
    findBinary('yt-dlp', dirs),
    findBinary('ffmpeg', dirs),
    findBinary('ffprobe', dirs)
  ]);

  return { ytdlp, ffmpeg, ffprobe };
}

export async function requireBinaries({ needFfmpeg = false, needFfprobe = false, localBinDir = null } = {}) {
  const bins = await detectBinaries({ localBinDir });

  if (!bins.ytdlp) {
    throw new Error(
      isWindows
        ? 'yt-dlp.exe not found in PATH or ./bin/.'
        : 'yt-dlp binary not found. Install it via your package manager (e.g. Arch Linux: sudo pacman -S yt-dlp).'
    );
  }

  if (needFfmpeg && !bins.ffmpeg) {
    throw new Error(
      isWindows
        ? 'ffmpeg.exe not found in PATH or ./bin/.'
        : 'ffmpeg binary not found. Install it via your package manager (e.g. Arch Linux: sudo pacman -S ffmpeg).'
    );
  }

  if (needFfprobe && !bins.ffprobe) {
    throw new Error(
      isWindows
        ? 'ffprobe.exe not found in PATH or ./bin/.'
        : 'ffprobe binary not found (usually bundled with ffmpeg).'
    );
  }

  return bins;
}