# GHOSTKIT

**548+ Free, 100% Offline Utility Tools** — Web, Android, macOS, Windows & Linux.

Everything runs locally on your device. **Zero uploads, zero analytics, zero tracking, zero `INTERNET` permission.**

---

## Downloads (`v1.0.0`)

- **Web App (PWA):** [harshitraj0073-star.github.io/GHOST_KIT](https://harshitraj0073-star.github.io/GHOST_KIT/)
- **Android (`.apk` / `.aab`):** [GitHub Releases](https://github.com/harshitraj0073-star/GHOST_KIT/releases/tag/v1.0.0)
- **macOS (Universal `.dmg`):** [GitHub Releases](https://github.com/harshitraj0073-star/GHOST_KIT/releases/tag/v1.0.0)
- **Windows (`.exe` / `.msi`):** [GitHub Releases](https://github.com/harshitraj0073-star/GHOST_KIT/releases/tag/v1.0.0)
- **Linux (`.AppImage` / `.deb` / `.rpm`):** [GitHub Releases](https://github.com/harshitraj0073-star/GHOST_KIT/releases/tag/v1.0.0)

### macOS Gatekeeper Note
Because the macOS `.dmg` is not notarized with a paid Apple Developer ID, macOS may show an "unidentified developer" warning on first launch. To open it:
1. Right-click **GHOSTKIT.app** → **Open** → **Open**, **or**
2. Run in Terminal:
   ```bash
   xattr -dr com.apple.quarantine /Applications/GHOSTKIT.app
   ```

---

## Privacy & Security

- **100% Offline:** `AndroidManifest.xml` requests **no `INTERNET` permission**.
- **Strict CSP:** `connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none';`
- **Verifiable Releases:** Android builds include `SHA256SUMS-android.txt` and GitHub Build Provenance Attestations (`actions/attest-build-provenance`).
- See [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md), and [SECURITY_AUDIT.md](SECURITY_AUDIT.md).

---

## Build from Source

### Prerequisites
- Node.js 24+
- Java 21 + Android SDK (for Android)
- Rust + Tauri v2 prerequisites (for Desktop)

### Web
```bash
npm ci
BUILD_TARGET=web npx vite build
```

### Android
```bash
npm ci
BUILD_TARGET=ext npx vite build
npx cap sync android
cd android && ./gradlew assembleRelease
```

### Desktop (Tauri v2)
```bash
npm ci
BUILD_TARGET=ext npx vite build
npx @tauri-apps/cli build
```

---

## License

MIT — see [LICENSE](LICENSE).
