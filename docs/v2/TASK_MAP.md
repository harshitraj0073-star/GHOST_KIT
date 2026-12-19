# GHOST_KIT v2.0 — Multi-Agent File Ownership & Task Map

## Shared Sequential-Only Files (Orchestrator Only)
Never edit concurrently across subagents:
- `package.json`, `index.html`, `src/App.tsx`, `src/main.tsx`, `src/vite-env.d.ts`
- `src/state/preferences.ts`, `src/styles/tokens.css`, `src/types/tool.ts`, `src/utils/router.ts`
- `src/i18n/index.ts`, `src/i18n/locales/*.json`, `src/i18n/spreadsheet-pdf.json`, `specs/locales.json`
- `src/tools/registry.ts`, `CHANGELOG.md`

## Agent Ownership
- **Agent A (Theming & Design System):** `public/theme-boot.js`, `src/styles/tokens.css`, `android/app/src/main/java/com/ghostkit/app/MainActivity.java`, `android/app/src/main/res/values/styles.xml`, `capacitor.config.json`, `tests/e2e/v2_theme.spec.ts`, `tests/unit/contrast_tokens.test.ts`
- **Agent B (Cleanup & Privacy):** `src/components/modals/SupportDialog.tsx` (delete), `src/components/pages/SettingsPage.tsx`, `src/components/pages/PrivacyPage.tsx`, creator-string scrub across `src/tools/**` & `src/engines/**`, `tests/unit/privacy_clean.test.ts`
- **Agent C (i18n):** `scripts/i18n-audit.mjs`, `docs/v2/I18N_META.json`, new Indic locales (`mr`, `gu`, `pa`, `ml`, `or`, `as`), `src/i18n/fonts.ts`, `src/components/layout/TopBar.tsx`, `tests/unit/i18n_audit.test.ts`
- **Agent D (Photo Studio):** `src/tools/images/PhotoStudioTool.tsx`, `src/tools/images/batch-m13-photo-studio.ts`, `src/engines/photo-studio.ts`, `src/engines/photo-studio.worker.ts`, `src/i18n/tools/v2_studios.json`, `tests/unit/photo_studio.test.ts`, `tests/e2e/photo_studio.spec.ts`
- **Agent E (Prompting Studio):** `src/tools/developer/PromptingStudioTool.tsx`, `src/tools/developer/batch-m13-prompting-studio.ts`, `src/engines/prompting-studio.ts`, `tests/unit/prompting_studio.test.ts`, `tests/e2e/prompting_studio.spec.ts`
- **Agent F (Online Mode & Desktop Sidecar):** `src/platform/capabilities.ts`, `src/platform/online-bridge.ts`, `src/tools/media/YoutubeDownloaderTool.tsx`, `src/tools/media/batch-m13-youtube.ts`, `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src-tauri/src/online.rs`, `src-tauri/capabilities/default.json`, `scripts/stage-sidecars.mjs`, `docs/v2/ONLINE_ANDROID_PLAN.md`, `docs/v2/SIDECAR_GUIDE.md`, `tests/e2e/offline_silence.spec.ts`, `tests/unit/online_capabilities.test.ts`
- **Agent G (UI/UX Reorganization & Redesign):** `docs/v2/IA_PROPOSAL.md`, `src/tools/subcategories.ts`, `src/components/pages/HomePage.tsx`, `src/components/pages/CategoryPage.tsx`, `src/components/layout/Sidebar.tsx`, `src/components/layout/MobileNav.tsx`, `src/components/modals/CommandPaletteDialog.tsx`, `src/components/shell/ToolShell.tsx`, `src/components/shell/StandardToolLayout.tsx`
- **Agent H (QA, Audit & Release Gate):** `docs/v2/FEATURE_STATUS.md`, `docs/v2/TOOL_AUDIT.md`, `docs/v2/BUNDLE_REPORT.md`, `docs/v2/GUARDRAIL_REPORT.md`, `docs/TOOL_AUTHORING.md`, `scripts/verify-guardrails.mjs`, `tests/unit/all_tools_audit.test.ts`, `tests/e2e/tools_viewport_audit.spec.ts`
