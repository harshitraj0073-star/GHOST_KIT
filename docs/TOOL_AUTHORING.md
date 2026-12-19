# GHOST_KIT Tool Authoring Guide

## 1. Registering a New Tool
1. Create your tool component under `src/tools/<category>/<ToolName>.tsx` accepting `ToolComponentProps`.
2. Create or append to a batch manifest matching `src/tools/<category>/batch-m*.ts` exporting `TOOLS: readonly ToolDefinition[]` (auto-discovered by `src/tools/registry.ts`).
3. Use `StandardToolLayout` (`src/components/shell/StandardToolLayout.tsx`) for consistent header, badges, and 360px mobile-safe layout.

## 2. Hard Guardrails
- **No `INTERNET` permission** and **no runtime network fetches** in default offline tools (`connect-src 'none'`).
- **No `URL.createObjectURL` blob workers** — use `new Worker(new URL('./my.worker.ts', import.meta.url), { type: 'module' })`.
- **No CDN assets** — bundle all fonts, WASM, and icons locally.

## 3. Localization (`i18n`)
- Add English tool metadata to `src/i18n/tools/*.json` and matching entries to all 28 `src/i18n/locales/*.json` files.
- Run `npm run check:i18n && npm run audit:i18n` before committing.
