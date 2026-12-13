# GHOSTKIT Changelog — Performance & Depth Glass 2.0 Upgrade

## Part A — Mobile-Web Performance & Scroll Smoothness
1. **Strict 3-Surface Backdrop Blur Budget (`src/styles/tokens.css`, `MobileNav.tsx`):**
   - Removed `backdrop-filter: blur(14px)` from `.jk-surface`, `.jk-surface-lg`, and `.jk-dropzone-striped` (scrolling cards).
   - Replaced scrolling card glass with GPU-free **Depth Glass 2.0 Fake Glass** (`linear-gradient(145deg, rgba(255,255,255,0.10), rgba(255,255,255,0.03))` + `inset 0 1px 0 rgba(255,255,255,0.18)`).
   - Capped `backdrop-filter` strictly to `TopBar`, `Floating Pill Nav`, and active `Sheet/Dialog` (`10px` on `high`, `8px` on `medium`, `none` on `low`).
2. **Single Pure-CSS Orbs Backdrop (`src/styles/tokens.css`, `AppLayout.tsx`):**
   - Replaced 3 separate `filter: blur(48px)` DOM nodes with **1 fixed, non-scrolling layer** (`.ghostkit-3d-bg`) using 3 pure CSS `radial-gradient` layers and `contain: strict`.
   - Slow `translate3d` drift runs only on `data-perf="high"` and automatically pauses while scrolling (`data-scrolling="true"`) or when hidden (`data-hidden="true"`).
3. **Compositor-Only Animations (`src/styles/tokens.css`, `MobileNav.tsx`):**
   - Removed transitions on `box-shadow`, `border-color`, `background-color`, and `width`. All interactive transitions use `transform` and `opacity` only.
   - Added zero-re-render auto-hide/reveal to the floating bottom pill nav via a single passive `rAF` scroll listener mutating `data-nav-hidden`.
4. **Windowed Virtualization & Memoization (`CategoryPage.tsx`, `CommandPaletteDialog.tsx`):**
   - Virtualized category lists >30 items (`Developer` 134 tools, `Images` 100 tools, etc.) so only the visible viewport + overscan renders in DOM (~12–24 cards instead of 134).
   - Memoized `CategoryToolCard` with `React.memo`, added `content-visibility: auto; contain: layout paint style`, and debounced search inputs (80ms).
5. **Adaptive Quality Tiers (`src/lib/perf.ts`, `SettingsPage.tsx`):**
   - Added automatic `high` / `medium` / `low` tier detection using `hardwareConcurrency`, `deviceMemory`, `prefers-reduced-motion`, and a 1.5s `rAF` frame-time probe.
   - Added `Animations & Performance: Auto / Full / Reduced` control in Settings.
6. **Android WebView & Hardware Tuning (`MainActivity.java`, `AndroidManifest.xml`):**
   - Enabled `android:hardwareAccelerated="true"` (kept zero `INTERNET` permission).
   - Enabled `setOffscreenPreRaster(true)`, `setDomStorageEnabled(true)`, `LOAD_DEFAULT`, `#06070D` background (eliminates white flash), `preferredRefreshRate` for 90/120Hz displays, debug-only `setWebContentsDebuggingEnabled(true)`, and native `vibrate(ms)` (`VibrationEffect.EFFECT_TICK`) haptics.

## Part B — Depth Glass 2.0 UI Upgrade
1. **Updated Design Tokens (`tokens.css`):** Deep `#06070D` base, `#0C0E1A`/`#12152A`/`#1A1E3A` surfaces, high-contrast `#F4F6FF` / `#A9B0D0` text, `24px` cards, `16px` buttons, `100dvh`, `overscroll-behavior: contain`, `touch-action: pan-y`.
2. **Home Bento Grid & Recent Strip (`HomePage.tsx`):** Asymmetric bento grid for Everyday Quick Tools (large hero tile for Photos to PDF) + horizontal "Continue where you left off" strip.
3. **Bottom Sheet Smart File Router (`UniversalFileDialog.tsx`):** Presented as a bottom sheet with drag handle (`28px` top radius) and single/multi-file AI routing.
4. **Full-Screen Command Search (`CommandPaletteDialog.tsx`):** Full-screen overlay with 80ms debounce and offline AI intent matching.
5. **Haptic Press Feedback (`src/lib/haptics.ts`):** Subtle `scale(0.97)` press + native Android `EFFECT_TICK` vibration on primary actions and nav taps.

---

## How to Tune Performance Tiers
- **Automatic (`Auto`):** `src/lib/perf.ts` inspects CPU cores, RAM, `prefers-reduced-motion`, and a 1.5-second post-paint `rAF` frame probe to set `document.documentElement.dataset.perf` to `high`, `medium`, or `low`.
- **Manual Override:** Open **Settings → Animations & Performance** and pick `Auto`, `Full` (`high`), or `Reduced` (`low`).
- **Developer Testing:** In Chrome DevTools (`chrome://inspect`), run `document.documentElement.dataset.perf = 'low'` (or `'medium'` / `'high'`) to test any tier live.
