# GHOST_KIT v2.0 — Information Architecture Proposal

## 1. Dedicated "Studios" Hub
- **Photo Studio** (`/tools/photo-studio/`) — *Offline* (5 presets, 8 sliders, BG remover, 2×/4× super-res & deblur)
- **Prompting Studio** (`/tools/prompting-studio/`) — *Offline + Online* (7 templates, rough-notes structurer, optional Desktop BYOK/Ollama expander)
- **YouTube Downloader** (`/tools/youtube-downloader/`) — *Online · Desktop* (local `yt-dlp` + `ffmpeg` sidecars)

## 2. 12 Categories & Sub-Category Grouping (`src/tools/subcategories.ts`)
Large categories (`images`, `pdf`, `developer`, `data`, `text`, `utilities`) are grouped into filterable sub-tabs inside `CategoryPage.tsx` (e.g., *Convert*, *Compress*, *Edit*, *Inspect*, *Generate*, *Format*, *Security*) so users never face an unorganized wall of 60+ cards.

## 3. Navigation & 3-Tap Reachability
- **Mobile TopBar:** Menu drawer, view title, Language Switcher (`Globe` + code), Offline/Online Mode pill, Theme toggle, Settings (all `>= 44×44px`).
- **Mobile Bottom Nav:** Home, Search, Favorites (`/favorites/`), Settings (`/settings/`) + Quick File Picker FAB.
- **Desktop Sidebar:** Studios spotlight, Favorites & Recents, 12 Categories with counts.
- **Command Palette (`⌘K` / `Ctrl+K`):** Multilingual fuzzy search across localized names, descriptions, slugs, keywords, and file extensions.
