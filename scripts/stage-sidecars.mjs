#!/usr/bin/env node
import { existsSync, mkdirSync, copyFileSync, chmodSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const TARGET_DIR = resolve('src-tauri/binaries');
mkdirSync(TARGET_DIR, { recursive: true });

const triple = (() => {
  try {
    return execFileSync('rustc', ['-vV'], { encoding: 'utf8' })
      .split('\n')
      .find((line) => line.startsWith('host:'))
      ?.replace('host:', '')
      .trim();
  } catch {
    return `${process.arch}-${process.platform}`;
  }
})();

const ext = process.platform === 'win32' ? '.exe' : '';
const bins = ['yt-dlp', 'ffmpeg'];

for (const bin of bins) {
  const locator = process.platform === 'win32' ? 'where' : 'which';
  let sourcePath = '';
  try {
    sourcePath = execFileSync(locator, [bin], { encoding: 'utf8' }).trim().split(/\r?\n/)[0];
  } catch {
    sourcePath = '';
  }

  if (!sourcePath || !existsSync(sourcePath)) {
    process.stderr.write(`[stage-sidecars] Skipping ${bin}: not found in PATH.\n`);
    continue;
  }

  const destPath = join(TARGET_DIR, `${bin}-${triple}${ext}`);
  copyFileSync(sourcePath, destPath);
  if (process.platform !== 'win32') {
    chmodSync(destPath, 0o755);
  }
  process.stdout.write(`[stage-sidecars] Staged ${bin} -> ${destPath}\n`);
}
