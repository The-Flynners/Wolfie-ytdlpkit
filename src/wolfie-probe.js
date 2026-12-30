import { runYtDlp, runFfprobe } from './wolfie-runner.js';

const DEFAULT_RAW_MOV_THRESHOLD_MB = 18;
const STANDARD_HEIGHTS = [720, 1080, 1440, 2160, 4320];

function estimateBytes(format, durationSec) {
  const direct = Number(format?.filesize || format?.filesize_approx || 0);
  if (direct > 0) return direct;

  const tbrKbps = Number(format?.tbr || format?.abr || 0);
  if (tbrKbps > 0 && durationSec > 0) {
    return ((tbrKbps * 1000) / 8) * durationSec;
  }

  return 0;
}

export async function probeVideoInfo(filePath, { localBinDir = null } = {}) {
  const fallback = {
    width: 1280,
    height: 720,
    vcodec: '',
    acodec: '',
    pixFmt: '',
    isWaReady: false
  };

  try {
    const { stdout } = await runFfprobe(
      [
        '-v',
        'error',
        '-show_entries',
        'stream=codec_type,codec_name,width,height,pix_fmt',
        '-of',
        'json',
        filePath
      ],
      { localBinDir }
    );

    const parsed = JSON.parse(stdout || '{}');
    const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
    const videoStream = streams.find((s) => s.codec_type === 'video');
    const audioStream = streams.find((s) => s.codec_type === 'audio');

    const width = Number(videoStream?.width) || 1280;
    const height = Number(videoStream?.height) || 720;
    const vcodec = String(videoStream?.codec_name || '').toLowerCase();
    const pixFmt = String(videoStream?.pix_fmt || '').toLowerCase();
    const acodec = String(audioStream?.codec_name || '').toLowerCase();

    const isVideoCompatible = vcodec === 'h264' && (pixFmt === 'yuv420p' || !pixFmt);
    const isAudioCompatible = !audioStream || acodec === 'aac';

    return {
      width,
      height,
      vcodec,
      acodec,
      pixFmt,
      isWaReady: isVideoCompatible && isAudioCompatible
    };
  } catch {
    return fallback;
  }
}

export async function probeYouTubeInfo(
  url,
  { rawMovThresholdMB = DEFAULT_RAW_MOV_THRESHOLD_MB, localBinDir = null } = {}
) {
  const { stdout } = await runYtDlp(
    ['--no-playlist', '--no-warnings', '--dump-single-json', url],
    { timeout: 30_000, maxBuffer: 15 * 1024 * 1024, localBinDir }
  );

  const info = JSON.parse(stdout);
  const durationSec = Number(info.duration || 0);
  const formats = Array.isArray(info.formats) ? info.formats : [];

  const videoFormats = formats.filter((f) => f.vcodec && f.vcodec !== 'none' && f.width && f.height);
  const audioFormats = formats.filter((f) => f.acodec && f.acodec !== 'none' && (!f.vcodec || f.vcodec === 'none'));

  // Detect real available resolutions for dynamic UI buttons (720p up to 8K)
  const detectedHeights = new Set(
    videoFormats.map((f) => Math.min(Number(f.width) || 0, Number(f.height) || 0))
  );
  const availableHeights = STANDARD_HEIGHTS.filter((h) =>
    [...detectedHeights].some((d) => d >= h - 40 && d <= h + 40)
  );
  if (!availableHeights.length && videoFormats.length) {
    availableHeights.push(Math.min(Number(info.width) || 1280, Number(info.height) || 720));
  }

  const bestRawVideo = [...videoFormats].sort(
    (a, b) => Math.min(b.width, b.height) - Math.min(a.width, a.height) || (b.tbr || 0) - (a.tbr || 0)
  )[0];

  const bestMp4Video =
    [...videoFormats]
      .filter((f) => Math.min(f.width, f.height) <= 1080)
      .sort(
        (a, b) => Math.min(b.width, b.height) - Math.min(a.width, a.height) || (b.tbr || 0) - (a.tbr || 0)
      )[0] || bestRawVideo;

  const bestAudio = [...audioFormats].sort((a, b) => (b.abr || b.tbr || 0) - (a.abr || a.tbr || 0))[0];
  const audioBytes = estimateBytes(bestAudio, durationSec);

  const rawVideoBytes = estimateBytes(bestRawVideo, durationSec);
  const mp4VideoBytes = estimateBytes(bestMp4Video, durationSec);

  const rawTotalMB = rawVideoBytes > 0 ? (rawVideoBytes + audioBytes) / (1024 * 1024) : 0;
  const mp4TotalMB = mp4VideoBytes > 0 ? (mp4VideoBytes + audioBytes) / (1024 * 1024) : rawTotalMB;

  const rawW = Number(bestRawVideo?.width || info.width || 1280);
  const rawH = Number(bestRawVideo?.height || info.height || 720);
  const mp4W = Number(bestMp4Video?.width || rawW);
  const mp4H = Number(bestMp4Video?.height || rawH);
  const rawMinDim = Math.min(rawW, rawH);

  const needsMovOption =
    rawTotalMB >= rawMovThresholdMB ||
    rawMinDim > 1080 ||
    (bestRawVideo?.format_id !== bestMp4Video?.format_id && rawTotalMB >= 15);

  return {
    platform: 'YouTube',
    mediaKind: 'Video',
    title: (info.title || 'Untitled').slice(0, 140),
    uploader: info.uploader || info.channel || 'YouTube',
    durationSec,
    url: info.webpage_url || url,
    availableHeights,
    mp4Spec: {
      width: mp4W,
      height: mp4H,
      sizeMB: mp4TotalMB
    },
    rawSpec: {
      width: rawW,
      height: rawH,
      sizeMB: rawTotalMB
    },
    needsMovOption
  };
}