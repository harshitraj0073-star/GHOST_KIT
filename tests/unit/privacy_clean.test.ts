import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

const BANNED_PATTERNS = [/wickedcroc/i, /arorabuilds/i, /Vishal\s+Arora/i];
const SCAN_DIRS = ['src', 'public', 'ext', 'scripts'];
const SCAN_FILES = ['index.html', 'package.json', 'README.md', 'PRIVACY.md'];
const TEXT_EXTS = new Set(['.ts', '.tsx', '.js', '.mjs', '.json', '.css', '.html', '.md', '.xml']);

function collectFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, out);
    } else if (TEXT_EXTS.has(path.extname(entry.name).toLowerCase())) {
      out.push(full);
    }
  }
  return out;
}

describe('Phase 1.3: Creator & SupportDialog Scrub Regression Check', () => {
  it('contains zero occurrences of leftover creator email, handle, or name', () => {
    const files = [
      ...SCAN_DIRS.flatMap((d) => collectFiles(path.join(rootDir, d))),
      ...SCAN_FILES.map((f) => path.join(rootDir, f)).filter((f) => fs.existsSync(f))
    ];
    const hits: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      for (const pattern of BANNED_PATTERNS) {
        if (pattern.test(content)) {
          hits.push(`${path.relative(rootDir, file)} matched ${pattern}`);
        }
      }
    }
    expect(hits).toEqual([]);
  });

  it('has removed SupportDialog.tsx', () => {
    expect(fs.existsSync(path.join(rootDir, 'src/components/modals/SupportDialog.tsx'))).toBe(false);
  });
});
