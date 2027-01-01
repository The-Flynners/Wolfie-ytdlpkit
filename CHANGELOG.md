# Changelog

All notable changes to **Wolfie-ytdlpkit** are documented in this file.

## [Unreleased]
### Added
- Auto-generated `.zip` archive alongside the npm `.tgz` tarball for GitHub Releases (`2522088`).

## [3.0.5] - 2027-01-01
### Added
- Dynamic 2K/4K/8K & no-audio download options, filtered search, batch queue, and `tmux` `SIGHUP` safety (`21a82bb`).
- npm Trusted Publishing workflow with **Provenance** (`d6000ca`).
- `publishConfig` registry URL in `package.json` (`87c5f78`).

### Fixed
- Matched `repository.url` casing for npm provenance verification (`265cf06`).
- Replaced `actions/checkout` with native Git SHA-256 fetch (`cee0d52`).
- Initialized SHA-256 repository prior to checkout in CI (`0ad9780`).

### Changed
- Bumped release version to `3.0.5` (`fa46347`).

## [2.0.6]
### Changed
- Updated version to `2.0.6` in `package.json` and `package-lock.json` (`66e78bf`).
- Removed old `.github/workflows/publish-release.yml` (`ba059b5`).

### Added
- Initial GitHub Actions workflow for publishing releases (`e8135c9`).

## [1.0.4]
### Changed
- Released version `1.0.4` (`1cbd26e`).
- Updated package metadata for `@the-flynners` (`08c3878`).
- Migrated package name to scoped `@the-flynners/wolfie-ytdlpkit` in `README.md` and `package.json` (`b3383e3`).

## [1.0.3]
### Added
- Enhanced `README.md` and Web UI with npm version and download badges, improved layout/styling, and 10-minute automatic cleanup for downloads (`2be10e1`).
- Released version `1.0.3` (`32a5848`).

## [1.0.2]
### Fixed
- Fixed `bin` path in `package.json` (`945d467`).

### Changed
- Released version `1.0.2` (`0c4c32f`).

## [1.0.1]
### Added
- Android (Termux) support and enhanced platform details in `README.md` (`ac5db8b`).
- Detailed functionality overview in `README.md` and local web server (`server.js`) implementation (`c5bb593`).
- Released version `1.0.1` (`804b715`).

## [Initial Development]
### Added
- Initial `Wolfie-ytdlpkit` CLI implementation (`ytw`) with help and download options (`dab24ca`).
- Core library implementation (`67c52fa`).
- Project documentation (`README.md`), top banner image, and `.gitignore` (`601ca3c`, `4631ecb`, `c43c3fe`, `9d04e53`, `680a1f1`, `7710c85`, `0c3abb2`).
- Initial commit (`1765151`).
