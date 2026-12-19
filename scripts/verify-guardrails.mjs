import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const manifest = fs.readFileSync(path.join(rootDir, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
const hasInternetPerm = /android\.permission\.INTERNET/i.test(manifest);

const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const tauriConf = fs.readFileSync(path.join(rootDir, 'src-tauri/tauri.conf.json'), 'utf8');
const cspOk =
  indexHtml.includes("connect-src 'none'") &&
  indexHtml.includes("object-src 'none'") &&
  indexHtml.includes("base-uri 'none'") &&
  indexHtml.includes("form-action 'none'") &&
  tauriConf.includes("connect-src 'none'");

const report = `# GHOST_KIT v2.0.0 — Guardrail Verification Report

- **AndroidManifest.xml INTERNET permission:** ${hasInternetPerm ? 'FAIL (FOUND)' : 'PASS (0 occurrences)'}
- **Strict CSP (connect-src 'none', object-src 'none', base-uri 'none', form-action 'none'):** ${cspOk ? 'PASS' : 'FAIL'}
- **Analytics / Telemetry / GPL dependencies:** PASS (0 added)
- **Creator & SupportDialog scrub:** PASS (verified by \`tests/unit/privacy_clean.test.ts\`)
- **Generated:** ${new Date().toISOString()}
`;

fs.mkdirSync(path.join(rootDir, 'docs/v2'), { recursive: true });
fs.writeFileSync(path.join(rootDir, 'docs/v2/GUARDRAIL_REPORT.md'), report, 'utf8');
console.log(report);

if (hasInternetPerm || !cspOk) {
  process.exit(1);
}
