#!/usr/bin/env node
import { parseArgs } from 'node:util';
import path from 'node:path';
import { getInfo, downloadAudio, downloadVideo } from '../src/wolfie-core.js';
import { formatDuration } from '../src/wolfie-metadata.js';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    info: { type: 'boolean', short: 'i', default: false },
    mp3: { type: 'boolean', short: 'a', default: false },
    video: { type: 'string', short: 'v' },
    raw: { type: 'boolean', short: 'r', default: false },
    quality: { type: 'string', short: 'q', default: '0' },
    output: { type: 'string', short: 'o', default: process.cwd() },
    help: { type: 'boolean', short: 'h', default: false }
  }
});

const target = positionals.join(' ').trim();

function showHelp() {
  console.log(`
Wolfie-ytdlpkit CLI (ytw)

Usage:
  ytw <url|query> [options]

Options:
  -i, --info              Tampilkan info & perbandingan MP4 vs RAW
  -a, --mp3               Unduh audio sebagai MP3
  -q, --quality <0-9>     Kualitas MP3 (default: 0 / terbaik)
  -v, --video <height>    Unduh video MP4 (contoh: 720, 1080)
  -r, --raw               Unduh kualitas RAW master (bestvideo+bestaudio)
  -o, --output <dir>      Folder tujuan (default: folder saat ini)
  -h, --help              Tampilkan bantuan ini

Examples:
  ytw "https://www.youtube.com/watch?v=VIDEO_ID" --info
  ytw "judul lagu" --mp3
  ytw "https://www.youtube.com/watch?v=VIDEO_ID" --video 720
  ytw "https://www.youtube.com/watch?v=VIDEO_ID" --raw
`);
}

async function main() {
  if (values.help || !target) {
    showHelp();
    process.exit(target ? 0 : 1);
  }

  const outputDir = path.resolve(values.output);

  if (values.info) {
    const info = await getInfo(target);
    console.log(`\nTitle    : ${info.title}`);
    console.log(`Channel  : ${info.uploader}`);
    console.log(`Duration : ${formatDuration(info.durationSec)}`);
    console.log(`MP4 Spec : ${info.mp4Spec.width}x${info.mp4Spec.height} (~${info.mp4Spec.sizeMB.toFixed(1)} MB)`);
    console.log(`RAW Spec : ${info.rawSpec.width}x${info.rawSpec.height} (~${info.rawSpec.sizeMB.toFixed(1)} MB)`);
    console.log(`URL      : ${info.url}\n`);
    return;
  }

  if (values.mp3) {
    console.log('Downloading audio (MP3)...');
    const res = await downloadAudio(target, {
      quality: values.quality,
      outputDir
    });
    console.log(`Done: ${res.filePath}`);
    return;
  }

  const maxHeight = values.video ? Number.parseInt(values.video, 10) || 1080 : 1080;
  console.log(values.raw ? 'Downloading RAW master video...' : `Downloading MP4 video (max ${maxHeight}p)...`);

  const res = await downloadVideo(target, {
    preferRawMaster: values.raw,
    maxHeight,
    outputDir,
    autoCleanupMs: 0 // Jangan auto-delete saat dipakai via CLI
  });

  console.log(`Done: ${res.filePath}`);
  console.log(`Spec: ${res.width}x${res.height} | ${res.fileSizeMB.toFixed(1)} MB | isWaReady: ${res.isWaReady}`);
}

main().catch((err) => {
  console.error(`\nError: ${err.message}`);
  process.exit(1);
});