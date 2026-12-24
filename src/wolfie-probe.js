import { runYtDlp, runFfprobe } from './wolfie-runner.js';

const DEFAULT_RAW_MOV_THRESHOLD_MB = 18;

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
  const formats = Array.isArray(info.formats) ? info.formats : [];

  const videoFormats = formats.filter((f) => f.vcodec && f.vcodec !== 'none' && f.width && f.height);
  const audioFormats = formats.filter((f) => f.acodec && f.acodec !== 'none' && (!f.vcodec || f.vcodec === 'none'));

  // Stream video mentah tertinggi (bisa 1080p60/2K/4K/8K)
  const bestRawVideo = [...videoFormats].sort(
    (a, b) => Math.min(b.width, b.height) - Math.min(a.width, a.height) || (b.tbr || 0) - (a.tbr || 0)
  )[0];

  // Stream video MP4 standar <= 1080p untuk inline player / WhatsApp
  const bestMp4Video =
    [...videoFormats]
      .filter((f) => Math.min(f.width, f.height) <= 1080)
      .sort(
        (a, b) => Math.min(b.width, b.height) - Math.min(a.width, a.height) || (b.tbr || 0) - (a.tbr || 0)
      )[0] || bestRawVideo;

  const bestAudio = [...audioFormats].sort((a, b) => (b.abr || b.tbr || 0) - (a.abr || a.tbr || 0))[0];
  const audioBytes = Number(bestAudio?.filesize || bestAudio?.filesize_approx || 0);

  const rawVideoBytes = Number(bestRawVideo?.filesize || bestRawVideo?.filesize_approx || 0);
  const mp4VideoBytes = Number(bestMp4Video?.filesize || bestMp4Video?.filesize_approx || 0);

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
    durationSec: Number(info.duration || 0),
    url: info.webpage_url || url,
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