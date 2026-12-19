# GHOST_KIT v2.0 — Phase 6 Feature Freeze Status

**Tag:** `v2-features-complete` (local-only)  
**Branch:** `feat/v2-full-polish`

| Feature | Status | Notes |
|---|---|---|
| 1.1 Android WebView Light/Dark fix | **done** | Pre-paint `public/theme-boot.js`, `.ghostkit-3d-bg` repaint fix, `MainActivity.java` `FORCE_DARK_OFF` / `setAlgorithmicDarkeningAllowed(false)` + native system bars |
| 1.2 Remove `SupportDialog` / X reminder | **done** | Deleted `SupportDialog.tsx`, unwired timer/settings/state/locales |
| 1.3 Scrub creator email & handles | **done** | Removed `wickedcroc@gmail.com`, `Vishal Arora`, `@arorabuilds`; guarded by `tests/unit/privacy_clean.test.ts` |
| 2.1 Add 6 Indic locales + local Noto fonts | **done** | Added `mr`, `gu`, `pa`, `ml`, `or`, `as` (28 total locales) with lazy `@fontsource/noto-sans-*` CSS |
| 2.2 Full i18n audit | **done** | `scripts/i18n-audit.mjs` + `tests/unit/i18n_audit.test.ts` (28/28 locales, 1,335 keys, 552 tools) |
| 2.3 Universal Language Switcher | **done** | Replaced mobile header `Local` pill with accessible `language-switcher` (`min-w-[44px] min-h-[44px]`) |
| 3. Photo Studio | **done** | 5 presets, 8 sliders, Undo/Redo, Before/After compare, Web Worker Background Remover (feather + brush), Tiled 2×/4× Super-Res & Deblur with Cancel |
| 3.x GFPGAN / CodeFormer face restoration | **skipped** | >25 MB weights & non-commercial S-Lab license; documented per guardrails |
| 4. Prompting Studio | **done** | 7 templates, offline rough-notes structurer, token estimator, `.md`/`.json` export, local favorites |
| 5. Offline/Online Mode + YouTube Downloader | **done** | `canGoOnline()` desktop-only gate, `ONLINE_MODE` atomic Rust gate, OS Keychain BYOK, `yt-dlp` + `ffmpeg` sidecar downloader, `offline_silence.spec.ts` |
| 5.x Online Android build flavor | **skipped** | Documented in `docs/v2/ONLINE_ANDROID_PLAN.md`; default Android stays 100% offline with zero `INTERNET` permission |
