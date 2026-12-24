<div align="center">

# ⌬ Wolfie-ytdlpkit ⌬

**Zero-bloat `yt-dlp` toolkit for Node.js, Linux CLI, and Windows.**

<p>
  <img src="https://img.shields.io/badge/Node.js-21%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Platform-Linux%20%7C%20Windows-blue?style=flat-square" alt="Platform" />
  <img src="https://img.shields.io/badge/Powered%20by-yt--dlp%20%26%20FFmpeg-red?style=flat-square" alt="Powered by yt-dlp" />
  <img src="https://img.shields.io/badge/License-MIT-black?style=flat-square" alt="License" />
</p>

<!-- Top Banner (replace with your custom design later) -->
<img src="./assets/banner-top.png" alt="Wolfie-ytdlpkit Banner" width="100%" />

<br /><br />

<!-- GitHub Profile Picture Centered -->
<a href="https://github.com/afh21-21">
  <img src="https://github.com/afh21-21.png?size=160" width="120" height="120" style="border-radius: 50%;" alt="The_Flynner's Profile" />
</a>

### Built by [The_Flynner's (`afh21-21`)](https://github.com/afh21-21)

</div>

---

## About

**Wolfie-ytdlpkit** is a lightweight, modular ES Module wrapper built around **yt-dlp** and **FFmpeg**. It is designed to run cleanly in three environments without unnecessary bloat:

- **WhatsApp Bots (Baileys / Wolfie Tempest):** Clean `import` API returning `Buffer`, `stream`, or file paths with structured JSON metadata—no messy stdout spam.
- **Linux CLI (`ytw`):** Fast, terminal-first downloader for daily use.
- **Windows App:** Ready to be packaged into a standalone executable with automatic binary detection for `yt-dlp.exe` and `ffmpeg.exe`.

> **Credits & Attribution:** This project is a wrapper and toolkit interface only. All media extraction and downloading are powered entirely by **[yt-dlp](https://github.com/yt-dlp/yt-dlp)** and **[FFmpeg](https://ffmpeg.org/)**.

---

<div align="center">
  <!-- Secondary Banner (replace with your custom design later) -->
  <img src="./assets/banner-top.png" alt="Wolfie-ytdlpkit Banner" width="100%" />
</div>

---

## Prerequisites

Make sure `yt-dlp` and `ffmpeg` are installed and available in your system `PATH`:

- **Arch Linux:** `sudo pacman -S yt-dlp ffmpeg`
- **Ubuntu / Debian:** `sudo apt install yt-dlp ffmpeg`
- **Windows:** Place `yt-dlp.exe` and `ffmpeg.exe` in your system `PATH` or local binary directory.

---

## Installation

### As a Library (Node.js / Baileys Bot)
```bash
npm install wolfie-ytdlpkit

```

## How It Works

**Wolfie-ytdlpkit** acts as a lightweight, zero-dependency orchestration layer on top of `yt-dlp`, `ffmpeg`, and `ffprobe`—built entirely with native Node.js modules (`node:*`).

```text
Node.js Bot / CLI (`ytw`) / Local Web UI (`server.js`)
                        │
                        ▼
               src/wolfie-core.js
       (Orchestrates search, metadata & downloads)
        │               │               │
        ▼               ▼               ▼
src/wolfie-detect.js  src/wolfie-probe.js  src/wolfie-metadata.js
 (Auto-locate bins)   (Codec & size check)  (Clean titles & ID3)
        │
        ▼
src/wolfie-runner.js
 (Safe `execFile` wrapper — no shell injection)
        │
        ▼
Output: File Path (`./temp/`) • JSON Metadata • HTTP Stream
```

* Binary Auto-Detection (wolfie-detect.js): Automatically locates yt-dlp, ffmpeg, and ffprobe in your system PATH (Linux/Windows) or a local ./bin/ directory for portable setups.

* Safe Process Execution (wolfie-runner.js): Runs media binaries via Node's execFile with strict argument arrays—preventing command injection and buffering issues caused by special characters in video titles.

* Smart Media Analysis (wolfie-probe.js):

* Inspects available streams before downloading, estimating file sizes from bitrate (tbr/abr) and duration when YouTube omits filesize.

* Checks downloaded video codecs (h264, yuv420p, aac) via ffprobe and exposes an isWaReady flag so WhatsApp bots can skip unnecessary FFmpeg re-encoding.

* Metadata & Clean Filenames (wolfie-metadata.js): Strips OS-illegal characters and noisy tags (e.g., (Official Video), VEVO, - Topic), splits artist and title, and embeds ID3 metadata into MP3 outputs.

* Local Temp Management (wolfie-utils.js): Stores temporary downloads inside a self-contained ./temp/ directory with automatic TTL-based cleanup so your system temp stays uncluttered.

### As a Global CLI (Linux / Terminal)

```bash
npm install -g wolfie-ytdlpkit

```

---

## Usage

### 1. Library Mode (Baileys / Node.js)

```javascript
import { getInfo, downloadAudio, downloadVideo } from 'wolfie-ytdlpkit';

const url = '[https://www.youtube.com/watch?v=VIDEO_ID](https://www.youtube.com/watch?v=VIDEO_ID)';

// Fetch video metadata
const info = await getInfo(url);
console.log(info.title, info.duration);

// Download audio (MP3)
const audio = await downloadAudio(url, { quality: '128k' });

// Download video (MP4)
const video = await downloadVideo(url, { resolution: '720p' });

```

### 2. CLI Mode (`ytw`)

```bash
# Show video info
ytw <url> --info

# Download audio as MP3
ytw <url> --mp3

# Download video (720p)
ytw <url> --video 720p

```

---

## Project Structure

```text
Wolfie-ytdlpkit/
├── assets/
│   ├── banner-top.png      # Main header banner
├── src/
│   ├── index.js            # Public API (Node.js / Baileys)
│   ├── runner.js           # yt-dlp spawn wrapper
│   └── detect.js           # Auto-detect yt-dlp & ffmpeg binaries
├── bin/
│   └── cli.js              # CLI entrypoint (ytw)
├── package.json
└── README.md

```

<div align="center">
  <!-- Secondary Banner (replace with your custom design later) -->
  <img src="./assets/banner-top.png" alt="Wolfie-ytdlpkit Banner" width="100%" />
</div>

## License & Credits

* Created by **[The_Flynner's (`afh21-21`)](https://github.com/afh21-21)**.
* Powered by **[yt-dlp](https://github.com/yt-dlp/yt-dlp)** (Unlicense) and **[FFmpeg](https://ffmpeg.org/)**.
* Licensed under the **MIT License**.
