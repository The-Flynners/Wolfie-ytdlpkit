# Security Policy

## Supported Versions

Only the latest published release receives security fixes and updates.

| Version | Supported |
| ------- | --------- |
| `3.x` (latest) | :white_check_mark: |
| `2.x` | :x: |
| `1.x` | :x: |

## Reporting a Vulnerability

If you discover a security vulnerability (such as command injection, path traversal, arbitrary file read/write, or unsafe binary execution), **please do not open a public GitHub Issue**.

Instead, report it privately via:

- **GitHub Private Vulnerability Reporting:** Open the **Security** tab in `The-Flynners/Wolfie-ytdlpkit` and click **Report a vulnerability**.

Please include:

1. A clear description of the vulnerability and its potential impact.
2. Steps to reproduce or a minimal proof of concept.
3. Affected version, Node.js version, and operating system (Linux / Windows / Termux).

## Scope & Architecture Notes

- **Wolfie-ytdlpkit** invokes `yt-dlp`, `ffmpeg`, and `ffprobe` as external system binaries through `src/wolfie-runner.js` using Node.js `execFile` with explicit argument arrays (no shell string interpolation).
- Temporary downloaded files are stored locally inside `./temp/` and automatically purged after expiration (10 minutes).
- Vulnerabilities originating inside `yt-dlp`, `FFmpeg`, or `FFprobe` themselves should be reported to their respective upstream maintainers.
