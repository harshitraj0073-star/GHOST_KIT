# GHOSTKIT Native-Feel Performance Report

## Top Bottlenecks Identified & Fixed
1. **Unbounded `backdrop-filter` on Scrolling Cards:** Removed `backdrop-filter: blur(14–16px)` from all `.jk-surface` cards and Drop cards; replaced with GPU-free Depth Glass 2.0 fake glass gradients. Kept `backdrop-filter` strictly to ≤3 chrome surfaces (`TopBar`, `Floating Pill Nav`, open `Sheet/Dialog`), disabled on `low` tier.
2. **3 Blurred Orb DOM Nodes (`filter: blur(48px)`):** Replaced with 1 fixed `contain: strict` pure-CSS `radial-gradient` layer that pauses drift while scrolling or backgrounded.
3. **Single Monolithic Main JS Bundle (`550 KB`):** Added Vite `manualChunks` splitting `vendor-react`, `vendor-icons`, `vendor-pdf`, `vendor-zip`, and `vendor-markup`, plus `esbuild.drop: ['console', 'debugger']` and `sourcemap: false`.
4. **White Flash on Cold Start:** Added inline `#06070D` HTML splash with the custom GHOSTKIT skull-ghost logo (`./ghostkit-logo.png`), dismissed after 2× `requestAnimationFrame` once React mounts, paired with `#06070D` WebView background and matching Android adaptive icon background.
5. **Main-Thread File IO in Native Bridge:** Moved `saveFile()` Base64 decoding + `MediaStore.Downloads` writing in `MainActivity.java` onto a background `ExecutorService`.
6. **134-Item Unvirtualized Category Lists:** Added windowed virtualization + `React.memo` + `content-visibility: auto` in `CategoryPage.tsx` (renders only ~12–24 visible cards).
7. **Touch & Scroll Polish:** Disabled Android overscroll glow (`OVER_SCROLL_NEVER`), disabled accidental pinch/double-tap zoom (`user-scalable=no`), locked portrait orientation, added `WindowInsetsCompat.Type.ime()` smooth keyboard padding, and added `user-select: none` globally (re-enabled in inputs/code).
8. **Adaptive Tiers + Battery Saver + Runtime Hz Detection:** `src/lib/perf.ts` detects `60`/`90`/`120` Hz and Android `PowerManager.isPowerSaveMode()`, automatically stepping down to `low` tier on low-end devices or Battery Saver.

## Offline Verification
- `AndroidManifest.xml`: **0 `INTERNET` permissions**.
- Zero remote fonts, CDNs, or analytics.
