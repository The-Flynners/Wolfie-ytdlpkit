# Contributing to Wolfie-ytdlpkit

Thank you for contributing to **Wolfie-ytdlpkit**! This project follows a **Zero Bloat, Total Control** philosophy. Please review these guidelines before opening a Pull Request.

## Engineering Rules

1. **Zero External Runtime Dependencies:** Rely strictly on native Node.js modules (`node:*`). Do not add packages to `dependencies` in `package.json`.
2. **ES Modules:** Use clean ES Module syntax (`import` / `export`).
3. **Safe Process Execution:** Always invoke `yt-dlp`, `ffmpeg`, and `ffprobe` through `execFile` with explicit argument arrays in `src/wolfie-runner.js`—never construct shell command strings.
4. **Cross-Platform Compatibility:** Changes must work cleanly across Linux, Windows, and Android (Termux). Keep `tmux` / `SIGHUP` safety intact for long-running downloads.
5. **No Third-Party Bloat:** Do not add tracking scripts, ads, watermarks, or promotional boilerplate.

## Local Setup

```bash
git clone [https://github.com/The-Flynners/Wolfie-ytdlpkit.git](https://github.com/The-Flynners/Wolfie-ytdlpkit.git)
cd Wolfie-ytdlpkit
chmod +x bin/cli.js
npm link

```

Make sure `yt-dlp` and `ffmpeg` are installed and accessible in your system `PATH` (or placed in a local `./bin/` directory).

## Running & Testing

* **CLI (`ytw`):** Test info, audio, video, and raw downloads (`ytw <url> --info`, `--mp3`, `--video 720`, `--raw`).
* **Local Web UI:** Run `node server.js` and verify at `http://localhost:3000`.
* **Bot / Library Integration:** Verify clean ES module exports (`getInfo`, `downloadAudio`, `downloadVideo`) without polluting `stdout`.

## Submitting Changes

1. Create a focused branch for your change:

```bash
git checkout -b feat/short-description
```


2. Keep commits clean and descriptive using conventional prefixes (`feat:`, `fix:`, `docs:`, `ci:`, `chore:`).
3. Open a Pull Request explaining **what** changed, **why**, and how you tested it.

## Release Process

Releases are automated via `.github/workflows/publish-release.yml` when a `v*` tag is pushed (publishing to npm with **Provenance** and generating `.tgz` / `.zip` GitHub Release assets). **Do not** manually bump `package.json` versions inside feature PRs.
