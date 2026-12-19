# Sidecar Guide (`yt-dlp` & `ffmpeg`)

## Overview
The Desktop YouTube Downloader (`YoutubeDownloaderTool`) delegates media downloads to `yt-dlp` and `ffmpeg` via `tokio::process::Command` in `src-tauri/src/online.rs`.

## Staging Sidecars
Run:
```bash
node scripts/stage-sidecars.mjs
```
This copies `yt-dlp` and `ffmpeg` from your system `PATH` into `src-tauri/binaries/<name>-<target-triple>` with executable permissions.

## Security & Sandboxing
- URLs are strictly validated (`https://` with `youtube.com` or `youtu.be` host; no leading `-` or whitespace).
- `yt-dlp` is invoked with array arguments (`--no-playlist`, `--no-exec`, `--restrict-filenames`).
- Output is sandboxed to `~/Downloads/GHOSTKIT`.
