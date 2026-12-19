# Online & Android Capability Plan (v2)

## Core Principle
GHOSTKIT remains **100% offline-first** on Android (Capacitor), Web, and Browser Extension targets.
- **No `INTERNET` permission** is declared on Android.
- **No CDN URLs** or external runtime fetches are permitted in the frontend bundle.
- Online features are gated behind `canGoOnline()` in `src/platform/capabilities.ts`, which returns `true` **only** when running inside the Tauri Desktop shell (`'__TAURI_INTERNALS__' in window`).

## Rust Backend Gate
- `ONLINE_MODE` (`AtomicBool`, default `false`) in `src-tauri/src/online.rs` must be explicitly enabled per session via `set_rust_online_mode(true)`.
- API keys for BYOK providers are stored in the OS Keychain (`keyring` service `"com.ghostkit.app"`), never in `localStorage` or plaintext files.
- Local inference (Ollama / LM Studio) and BYOK endpoints are invoked from Rust using `reqwest` with `rustls-tls`.
