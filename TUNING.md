# GHOSTKIT Performance Tuning Guide

## Adaptive Tiers (`src/lib/perf.ts`)
- **`high`:** 3D card scroll reveal, slow orb drift (paused during scroll), `10px` blur on TopBar/Nav/Sheet, ripples, View Transitions.
- **`medium`:** `8px` blur, lightweight entrance fades, static orbs.
- **`low` (also used on Battery Saver / `prefers-reduced-motion`):** `0px` blur (solid translucent chrome), no ripples, no View Transitions, crisp `scale(0.98)` tap feedback.

## How to Add Heavy Tools Safely
- Keep heavy libraries (`pdf-lib`, `pdfjs-dist`, `fflate`, `katex`) dynamically imported inside the tool module so Vite places them in their own lazy chunk.
- For multi-item loops on the main thread, use `runChunked()` or `yieldToMain()` from `src/lib/worker-pool.ts` so no task blocks the main thread for >50ms.
- Always call `URL.revokeObjectURL()` on cleanup and downscale photo previews before rendering.

## Hidden Developer Perf Panel
- Open **Settings**, scroll to the bottom, and tap **`GHOSTKIT v1.0.0`** 7 times to reveal live FPS, detected Hz, active `data-perf` tier, and JS heap usage.
