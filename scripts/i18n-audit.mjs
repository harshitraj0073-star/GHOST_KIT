import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const localesDir = path.join(rootDir, 'src', 'i18n', 'locales');
const toolsDir = path.join(rootDir, 'src', 'i18n', 'tools');
const extraLocales = JSON.parse(fs.readFileSync(path.join(rootDir, 'specs', 'locales.json'), 'utf8'));
const allLocales = ['en', ...extraLocales];

function loadCanonicalEnglish() {
  const enBase = JSON.parse(fs.readFileSync(path.join(localesDir, 'en.json'), 'utf8'));
  const mergedTools = { ...(enBase.tools || {}) };
  if (fs.existsSync(toolsDir)) {
    for (const file of fs.readdirSync(toolsDir).sort()) {
      if (!file.endsWith('.json')) continue;
      Object.assign(mergedTools, JSON.parse(fs.readFileSync(path.join(toolsDir, file), 'utf8')));
    }
  }
  return { ...enBase, tools: mergedTools };
}

function collectKeys(obj, prefix = '', out = new Set()) {
  if (typeof obj === 'string') {
    out.add(prefix);
  } else if (Array.isArray(obj)) {
    obj.forEach((v, i) => collectKeys(v, `${prefix}[${i}]`, out));
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      collectKeys(v, prefix ? `${prefix}.${k}` : k, out);
    }
  }
  return out;
}

const canonicalEn = loadCanonicalEnglish();
const enKeys = collectKeys(canonicalEn);

let missingTotal = 0;
for (const loc of allLocales) {
  const p = path.join(localesDir, `${loc}.json`);
  if (!fs.existsSync(p)) {
    console.error(`[i18n-audit] Missing locale file: ${loc}.json`);
    missingTotal++;
    continue;
  }
  const dict = loc === 'en' ? canonicalEn : JSON.parse(fs.readFileSync(p, 'utf8'));
  const locKeys = collectKeys(dict);
  for (const k of enKeys) {
    if (!locKeys.has(k)) {
      console.error(`[i18n-audit] ${loc}.json missing key: ${k}`);
      missingTotal++;
    }
  }
}

if (missingTotal > 0) {
  process.exit(1);
}
console.log(`[i18n-audit] PASSED: ${allLocales.length} locales verified (${enKeys.size} keys each, 0 missing).`);
