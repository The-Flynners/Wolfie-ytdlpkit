<div align="center">

# ⌬ Wolfie-ytdlpkit ⌬

**Zero-bloat `yt-dlp` toolkit for Node.js, Linux CLI, Windows, and Android (Termux).**

<p>
  <a href="https://www.npmjs.com/package/wolfie-ytdlpkit">
    <img src="https://img.shields.io/npm/v/wolfie-ytdlpkit?style=flat-square&logo=npm&logoColor=white&color=CB3837" alt="npm version" />
  </a>
  <a href="https://www.npmjs.com/package/wolfie-ytdlpkit">
    <img src="https://img.shields.io/npm/dt/wolfie-ytdlpkit?style=flat-square&logo=npm&logoColor=white&color=CC3534" alt="npm downloads" />
  </a>
  <a href="https://github.com/afh21-21/Wolfie-ytdlpkit/packages">
    <img src="https://img.shields.io/badge/GitHub%20Packages-afh21--21-181717?style=flat-square&logo=github&logoColor=white" alt="GitHub Packages" />
  </a>
  <img src="https://img.shields.io/badge/Node.js-20%2B-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Platform-Linux%20%7C%20Windows%20%7C%20Termux-blue?style=flat-square" alt="Platform" />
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

**Wolfie-ytdlpkit** is a lightweight, zero-dependency, modular ES Module wrapper built around **yt-dlp**, **FFmpeg**, and **FFprobe**. It is designed to run cleanly across multiple environments without unnecessary bloat:

- **WhatsApp Bots (Baileys / Wolfie Tempest):** Clean `import` API returning file paths, smart codec flags (`isWaReady`), and structured JSON metadata—no messy stdout spam.
- **Linux & Termux CLI (`ytw`):** Fast, terminal-first downloader for daily use.
- **Local Web UI (`server.js`):** Zero-dependency button-based interface accessible from any browser with automatic 10-minute TTL temp cleanup.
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
- **Android (Termux):** `pkg install nodejs-lts ffmpeg python git -y && pip install -U yt-dlp`
- **Windows:** Place `yt-dlp.exe` and `ffmpeg.exe` in your system `PATH` or local `./bin/` directory.

---

## Installation

### From npm (Recommended)

**As a Library (Node.js / Baileys Bot):**
```bash
npm install @the-flynners/wolfie-ytdlpkit

```

**As a Global CLI (`ytw`):**

```bash
npm install -g wolfie-ytdlpkit

```

### From GitHub Packages

```bash
npm install @afh21-21/wolfie-ytdlpkit --registry=[https://npm.pkg.github.com](https://npm.pkg.github.com)

```

### Local Development / From Source

```bash
git clone [https://github.com/afh21-21/Wolfie-ytdlpkit.git](https://github.com/afh21-21/Wolfie-ytdlpkit.git)
cd Wolfie-ytdlpkit
chmod +x bin/cli.js
npm link

```

---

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

* **Binary Auto-Detection (`wolfie-detect.js`):** Automatically locates `yt-dlp`, `ffmpeg`, and `ffprobe` in your system `PATH` (Linux/Windows/Termux) or a local `./bin/` directory for portable setups.
* **Safe Process Execution (`wolfie-runner.js`):** Runs media binaries via Node's `execFile` with strict argument arrays—preventing command injection and buffering issues caused by special characters in video titles.
* **Smart Media Analysis (`wolfie-probe.js`):**
* Inspects available streams before downloading, estimating file sizes from bitrate (`tbr`/`abr`) and duration when YouTube omits `filesize`.
* Checks downloaded video codecs (`h264`, `yuv420p`, `aac`) via `ffprobe` and exposes an **`isWaReady`** flag so WhatsApp bots can skip unnecessary FFmpeg re-encoding.


* **Metadata & Clean Filenames (`wolfie-metadata.js`):** Strips OS-illegal characters and noisy tags (e.g., `(Official Video)`, `VEVO`, `- Topic`), splits `artist` and `title`, and embeds ID3 metadata into MP3 outputs.
* **Local Temp Management (`wolfie-utils.js`):** Stores temporary downloads inside a self-contained `./temp/` directory with automatic 10-minute TTL-based cleanup so your storage stays uncluttered.

---

## Usage

### 1. Library Mode (Baileys / Node.js)

```javascript
import { getInfo, downloadAudio, downloadVideo } from 'wolfie-ytdlpkit';

const url = '[https://www.youtube.com/watch?v=VIDEO_ID](https://www.youtube.com/watch?v=VIDEO_ID)';

// Fetch video metadata
const info = await getInfo(url);
console.log(info.title, info.durationSec);

// Download audio (MP3)
const audio = await downloadAudio(url, { quality: '0' });

// Download video (MP4)
const video = await downloadVideo(url, { maxHeight: 720 });

```

### 2. CLI Mode (`ytw`)

```bash
# Show video info & MP4 vs RAW comparison
ytw <url> --info

# Download audio as MP3
ytw <url> --mp3

# Download video (720p)
ytw <url> --video 720

# Download RAW master quality
ytw <url> --raw

```

### 3. Local Web UI Mode

```bash
node server.js

```

Open **`http://localhost:3000`** in your browser, paste a YouTube link or song title, and click the format button.

---

## Android (Termux) Guide

### 1. Setup & Install

```bash
pkg update && pkg upgrade -y
pkg install nodejs-lts ffmpeg python git -y
pip install -U yt-dlp

# Grant access to Android internal storage
termux-setup-storage

# Install globally via npm
npm install -g @the-flynners/wolfie-ytdlpkit

```

### 2. Save Directly to Internal Storage (`Downloads`)

After running `termux-setup-storage`, your Android **Downloads** folder is mapped to `~/storage/downloads`. Use the `-o` (`--output`) flag to save files straight into it so they appear immediately in your Gallery / File Manager:

```bash
# Save MP3 directly to Android Downloads folder
ytw "[https://youtu.be/VIDEO_ID](https://youtu.be/VIDEO_ID)" --mp3 -o ~/storage/downloads

# Save 720p MP4 directly to Android Downloads folder
ytw "[https://youtu.be/VIDEO_ID](https://youtu.be/VIDEO_ID)" --video 720 -o ~/storage/downloads

```

### 3. Move Existing Files from Termux to Internal Storage

If you already downloaded a file inside the current Termux folder or `./temp/`, move or copy it to your Android **Downloads** folder with:

```bash
# Move a single file
mv "filename.mp3" ~/storage/downloads/

# Move all downloaded MP3/MP4 files from ./temp/ to Downloads
mv ./temp/*.mp3 ./temp/*.mp4 ~/storage/downloads/ 2>/dev/null

```

### 4. Share Directly via Local Web UI on Android

Run `node server.js` in Termux, then open **`http://localhost:3000`** in Chrome on your phone. Any file downloaded through the Web UI buttons is saved automatically to your browser's **Downloads** folder in internal storage.

> **Tip:** Run `termux-wake-lock` before starting `server.js` or downloading large RAW Master videos to prevent Android from killing Termux in the background.

---

## Project Structure

```text
Wolfie-ytdlpkit/
├── assets/
│   └── banner-top.png          # Main header banner
├── bin/
│   └── cli.js                  # CLI entrypoint (ytw)
├── src/
│   ├── index.js                # Public API (Node.js / Baileys)
│   ├── wolfie-core.js          # Search, playlist, video & audio downloader
│   ├── wolfie-detect.js        # Auto-detect yt-dlp, ffmpeg & ffprobe binaries
│   ├── wolfie-metadata.js      # Title cleaning, duration & LRC query helpers
│   ├── wolfie-probe.js         # Stream analysis & isWaReady codec checker
│   ├── wolfie-runner.js        # Safe execFile wrapper
│   └── wolfie-utils.js         # Temp folder management & concurrency helpers
├── web/
│   └── index.html              # Light/Dark mode Web UI
├── server.js                   # Zero-dependency HTTP server for Web UI
├── .gitignore
├── package.json
└── README.md

```

## License & Credits

* Created by **[The_Flynner's (`afh21-21`)](https://github.com/afh21-21)**.
* Powered by **[yt-dlp](https://github.com/yt-dlp/yt-dlp)** (Unlicense) and **[FFmpeg](https://ffmpeg.org/)**.
* Licensed under the **MIT License**.
