# GHOST_KIT Security Audit Report

## Threat Model
- **Assets:** User files, app integrity, release signing keys, GitHub repository.
- **Attackers:** Malicious files (XSS in SVG/HTML/Markdown, Zip-Slip `../`, ZIP bombs), tampered APKs/installers, supply-chain packages.
- **Entry Points:** File picker, clipboard paste, drag-and-drop, `GhostkitBridge.saveFile`, URL hash/query.

## Hardening Implemented
1. **Strict CSP & Referrer Policy (`index.html`):** `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none';` + `no-referrer`.
2. **XSS & File Guards (`src/security/sanitize.ts`, `src/security/file-guards.ts`):** Strict `DOMPurify` profiles for HTML/SVG, 100 MB file cap, Zip-Slip (`../`) & absolute path rejection.
3. **Android WebView & Bridge (`MainActivity.java`, `AndroidManifest.xml`):**
   - Zero `INTERNET` permission.
   - `android:allowBackup="false"`, `android:usesCleartextTraffic="false"`.
   - `setAllowFileAccess(false)`, `setAllowContentAccess(false)`, `setJavaScriptCanOpenWindowsAutomatically(false)`, `MIXED_CONTENT_NEVER_ALLOW`.
   - `GhostkitBridge.saveFile()` enforces 50 MB cap, filename sanitization, and `Downloads/GHOSTKIT/` MediaStore isolation.
4. **CI/CD Hardening (`.github/workflows/`):** Top-level `permissions: {}`, 40-char SHA-pinned actions, Dependabot, CodeQL.

## Residual Risks
- `style-src 'unsafe-inline'` is retained for dynamic Tailwind/KaTeX inline styles.
- `exceljs` (`unzipper`) and `vitest` (`tinypool`) upstream transitive advisories require major-version upgrades (`npm audit fix --force`) and are isolated from runtime network/filesystem access.
