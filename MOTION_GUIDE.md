# GHOSTKIT Motion & Tap Feedback Guide

## Architecture
- **Tokens (`src/styles/tokens.css`):** `--ease-out`, `--ease-spring`, `--ease-in-out`, `--dur-instant` (90ms), `--dur-fast` (160ms), `--dur-base` (260ms), `--dur-slow` (420ms).
- **Styles (`src/motion/motion.css`):** Strictly `transform` and `opacity` only (zero `box-shadow`, `filter`, `width`, `height`, or `background-position` animations).
- **Global Helper (`src/motion/tap.ts`):** Single delegated passive `pointerdown`/`pointermove`/`pointerup`/`pointercancel` listener (<2.5 KB). Zero React state for press feedback. Cancels press immediately if finger moves >8px (scroll intent).
- **Native Haptics (`MainActivity.java` + `src/lib/haptics.ts`):** `GhostkitAndroid.vibrateType("tick" | "click" | "heavy")` using `VibrationEffect.EFFECT_TICK`, `EFFECT_CLICK`, `EFFECT_HEAVY_CLICK` on Android 10+, throttled to max 1 per 60ms, toggleable in **Settings → Haptic feedback**.

## How to Add Tap Motion to Any Component
Add a single attribute: `data-tap="<preset>"`.

| Preset | Best For | Visual Motion | Haptic |
| :--- | :--- | :--- | :--- |
| `soft` | List rows, chips, pills | `scale(0.97)` + `opacity: 0.92`, spring release | `tick` |
| `card` | Bento tiles, category cards, tool cards, router actions | `scale(0.965)` + `translateY(1px)` + radial touch glow + ripple | `tick` |
| `button` | Primary CTA buttons, Download PDF, Add Photos | `scale(0.95)` + expanding touch-point ripple | `click` |
| `icon` | Menu, Theme toggle (`data-icon-spin="180"`), Settings (`data-icon-spin="60"`), Star | `scale(0.88)` + icon rotation spring | `tick` |
| `nav` | Bottom pill nav tabs | `scale(0.90)` + active icon bounce (`-3px`) | `click` |
| `fab` | Center `+` button | `scale(0.92)` + 90° plus rotation + ripple | `heavy` |
| `toggle` | Switches, segmented controls, AI Auto-Fit | `scale(0.96)` spring | `tick` |
| `link` | Drawer items & text links | `translateX(4px)` nudge | none |

## Performance Tiers & Reduced Motion
- **`high` / `medium`:** Full presets, touch-point ripples (max 1 per element, removed on `animationend`), View Transitions API page transitions.
- **`low` / `prefers-reduced-motion: reduce`:** Ripples, glow layers, and View Transitions are disabled; keeps clean `scale(0.98)` + `opacity: 0.9` press feedback.
