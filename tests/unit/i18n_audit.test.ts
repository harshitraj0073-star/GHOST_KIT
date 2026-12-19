import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

describe('Phase 2.2: Automated i18n Audit', () => {
  it('passes scripts/i18n-audit.mjs across all 28 locales', () => {
    const out = execFileSync('node', [path.join(rootDir, 'scripts/i18n-audit.mjs')], {
      cwd: rootDir,
      encoding: 'utf8'
    });
    expect(out).toContain('PASSED: 28 locales verified');
  });
});
