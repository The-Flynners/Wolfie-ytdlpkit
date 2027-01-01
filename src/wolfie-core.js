import fs from 'node:fs';
import path from 'node:path';
import { runYtDlp } from './wolfie-runner.js';
import { probeVideoInfo, probeYouTubeInfo } from './wolfie-probe.js';
import { sanitizeMediaFilename, resolveTrackMetadata, formatDuration } from './wolfie-metadata.js';
import {
  DEFAULT_TEMP_DIR,
  ensureDir,
  removeFileSafe,
  generateTimestampId,
  cleanupExpiredFiles,
  mapWithConcurrency
} from './wolfie-utils.js';

const DEFAULT_CACHE_TTL_MS = 10 * 60 * 1000;
const RAW_MOV_SIZE_THRESHOLD_MB = 18;
const YT_EXTRACTOR_ARGS = [];

export async function searchYouTube(query, limit = 10, { localBinDir = null } = {}) {
  const { stdout } = await runYtDlp(
    ['--flat-playlist', '--dump-json', '--no-warnings', `ytsearch${limit}:${query}`],
    { timeout: 30_000, maxBuffer: 10 * 1024 * 1024, localBinDir }
  );

  return stdout
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const item = JSON.parse(line);
      const videoId = item.id;
      return {
        videoId,
        url: item.webpage_url || item.url || `https://www.youtube.com/watch?v=${videoId}`,
        title: item.title || 'Untitled',
        durationSec: Number(item.duration || 0),
        timestamp: item.duration_string || formatDuration(item.duration),
        views: Number(item.view_count || 0),
        thumbnail:
          item.thumbnail ||
          (Array.isArray(item.thumbnails) && item.thumbnails.at(-1)?.url) ||
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        author: {
          name: item.uploader || item.channel || 'YouTube'
        }
      };
    });
}

export async function extractPlaylist(playlistUrl, limit = 10, { localBinDir = null } = {}) {
  const { stdout } = await runYtDlp(
    ['--flat-playlist', '--playlist-end', String(limit), '--dump-json', '--no-warnings', playlistUrl],
    { timeout: 45_000, maxBuffer: 10 * 1024 * 1024, localBinDir }
  );

  return stdout
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const item = JSON.parse(line);
      const videoId = item.id;
      return {
        url: item.webpage_url || item.url || `https://www.youtube.com/watch?v=${videoId}`,
        title: item.title || videoId || 'Untitled',
        uploader: item.uploader || item.channel || 'YouTube'
      };
    });
}

export async function resolveYouTubeTarget(queryOrTarget, { localBinDir = null } = {}) {
  if (queryOrTarget && typeof queryOrTarget === 'object' && queryOrTarget.url) {
    return {
      url: queryOrTarget.url,
      title: queryOrTarget.title || queryOrTarget.url,
      uploader: queryOrTarget.uploader || 'YouTube'
    };
  }

  const query = String(queryOrTarget || '').trim();
  const isLink = /youtube\.com|youtu\.be/i.test(query);

  if (isLink) {
    const cleanUrl = query.split(/\s+/)[0];
    let title = cleanUrl;
    let uploader = 'YouTube';
    try {
      const { stdout } = await runYtDlp(
        ['--no-playlist', '--no-warnings', ...YT_EXTRACTOR_ARGS, '--print', '%(title)s|||%(uploader)s', cleanUrl],
        { timeout: 25_000, localBinDir }
      );
      const [rawTitle, rawUploader] = stdout.trim().split('|||');
      if (rawTitle && rawTitle !== 'NA') title = rawTitle.slice(0, 140);
      if (rawUploader && rawUploader !== 'NA') uploader = rawUploader;
    } catch {}
    return { url: cleanUrl, title, uploader };
  }

  const results = await searchYouTube(query, 1, { localBinDir });
  if (!results.length) {
    throw new Error('Video or audio track not found.');
  }

  return {
    url: results[0].url,
    title: results[0].title,
    uploader: results[0].author?.name || 'YouTube'
  };
}

export async function getInfo(queryOrTarget, options = {}) {
  const { url } = await resolveYouTubeTarget(queryOrTarget, options);
  return probeYouTubeInfo(url, options);
}

export async function downloadVideo(
  queryOrTarget,
  {
    preferRawMaster = false,
    noAudio = false,
    maxHeight = 1080,
    outputDir = DEFAULT_TEMP_DIR,
    autoCleanupMs = DEFAULT_CACHE_TTL_MS,
    localBinDir = null
  } = {}
) {
  const targetDir = ensureDir(outputDir);
  if (autoCleanupMs > 0) cleanupExpiredFiles(targetDir, autoCleanupMs);

  const { url, title, uploader } = await resolveYouTubeTarget(queryOrTarget, { localBinDir });
  const cacheId = generateTimestampId();
  const suffix = noAudio ? '_noaudio' : preferRawMaster ? '_raw' : '';
  const filePath = path.join(targetDir, `${cacheId}${suffix}.mp4`);

  let formatSelector;
  if (noAudio) {
    formatSelector = `bv*[height<=${maxHeight}][ext=mp4]/bv*[height<=${maxHeight}]/bv*`;
  } else if (preferRawMaster || maxHeight > 1080) {
    formatSelector = `bv*[height<=${maxHeight}]+ba/b[height<=${maxHeight}]/bv*+ba/b`;
  } else {
    formatSelector = `bv*[height<=${maxHeight}][vcodec^=avc1][ext=mp4]+ba[ext=m4a]/bv*[height<=${maxHeight}][ext=mp4]+ba[ext=m4a]/b[height<=${maxHeight}][ext=mp4]/bv*[height<=${maxHeight}]+ba/b`;
  }

  await runYtDlp(
    [
      '--no-playlist',
      '--no-warnings',
      ...YT_EXTRACTOR_ARGS,
      '-f',
      formatSelector,
      '--merge-output-format',
      'mp4',
      '-o',
      filePath,
      url
    ],
    { timeout: 300_000, needFfmpeg: true, localBinDir }
  );

  if (!fs.existsSync(filePath)) {
    throw new Error('yt-dlp failed to generate the video file.');
  }

  const videoInfo = await probeVideoInfo(filePath, { localBinDir });
  const fileSizeMB = fs.statSync(filePath).size / (1024 * 1024);
  const minDim = Math.min(videoInfo.width, videoInfo.height);
  const needsMovOption =
    !preferRawMaster && (fileSizeMB >= RAW_MOV_SIZE_THRESHOLD_MB || (minDim >= 1080 && fileSizeMB >= 15));

  if (autoCleanupMs > 0) {
    setTimeout(() => removeFileSafe(filePath), autoCleanupMs).unref();
  }

  return {
    filePath,
    cacheId,
    title,
    uploader,
    url,
    width: videoInfo.width,
    height: videoInfo.height,
    vcodec: videoInfo.vcodec,
    acodec: videoInfo.acodec,
    isWaReady: videoInfo.isWaReady,
    fileSizeMB,
    isRawMaster: preferRawMaster,
    noAudio,
    needsMovOption,
    cleanup: () => removeFileSafe(filePath)
  };
}

export async function downloadAudio(
  queryOrTarget,
  {
    quality = '320K',
    format = 'mp3',
    outputDir = DEFAULT_TEMP_DIR,
    autoCleanupMs = DEFAULT_CACHE_TTL_MS,
    embedMetadata = true,
    localBinDir = null
  } = {}
) {
  const targetDir = ensureDir(outputDir);
  if (autoCleanupMs > 0) cleanupExpiredFiles(targetDir, autoCleanupMs);

  const { url, title, uploader } = await resolveYouTubeTarget(queryOrTarget, { localBinDir });
  const meta = resolveTrackMetadata(title, uploader);
  const ext = format === 'm4a' ? 'm4a' : 'mp3';
  const baseFileName = sanitizeMediaFilename(`${meta.title} - ${meta.artist}`, 'YouTube_Audio');

  const cacheId = generateTimestampId();
  const filePath = path.join(targetDir, `${cacheId}.${ext}`);

  const args = ['--no-playlist', '--no-warnings', ...YT_EXTRACTOR_ARGS];

  if (ext === 'm4a') {
    // Grab native AAC/M4A stream directly without lossy re-encoding
    args.push('-f', 'ba[ext=m4a]/ba');
  } else {
    args.push('-x', '--audio-format', 'mp3', '--audio-quality', String(quality));
    if (embedMetadata) {
      const safeId3Title = meta.title.replace(/"/g, '');
      const safeId3Artist = meta.artist.replace(/"/g, '');
      args.push(
        '--postprocessor-args',
        `ExtractAudio:-metadata title="${safeId3Title}" -metadata artist="${safeId3Artist}"`
      );
    }
  }

  args.push('-o', filePath, url);

  await runYtDlp(args, { timeout: 180_000, needFfmpeg: ext === 'mp3', localBinDir });

  if (!fs.existsSync(filePath)) {
    throw new Error('yt-dlp failed to generate the audio file.');
  }

  if (autoCleanupMs > 0) {
    setTimeout(() => removeFileSafe(filePath), autoCleanupMs).unref();
  }

  return {
    filePath,
    fileName: `${baseFileName}.${ext}`,
    baseFileName,
    cacheId,
    title: meta.title,
    artist: meta.artist,
    rawTitle: title,
    uploader,
    url,
    ext,
    cleanup: () => removeFileSafe(filePath)
  };
}

export async function downloadAudioBatch(
  targets,
  { concurrency = 2, maxItems = 10, ...audioOptions } = {}
) {
  const list = (Array.isArray(targets) ? targets : []).filter(Boolean).slice(0, maxItems);
  const failed = [];

  const results = await mapWithConcurrency(list, concurrency, async (target, idx) => {
    try {
      const audio = await downloadAudio(target, audioOptions);
      return { index: idx + 1, ...audio };
    } catch (err) {
      failed.push({
        index: idx + 1,
        target: typeof target === 'string' ? target : target?.title || target?.url,
        error: err?.message || 'Failed to download'
      });
      return null;
    }
  });

  return {
    ready: results.filter(Boolean),
    failed
  };
}