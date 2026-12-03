# Phantasma Maps — Frontend Workspace Rules

## Architecture & Visualization Invariants
- **Desktop vs. Mobile Canvas (`src/components/BubbleMap.jsx`):**
  - Desktop (`!isMobileViewport`) renders the **Concentric Orbital Radar + Tactical Polygon Nodes** (`src/graph/orbitalLayout.js`). Do not revert desktop nodes to circular bubble maps.
  - Mobile (`isMobileViewport === true`) delegates to **Finviz-style Treemap + Transfer Flow Overlay** (`src/components/MobileTreemapMap.jsx`, `src/graph/treemapLayout.js`).
- **Mobile Touch Scrolling & Selection (`src/components/MobileTreemapMap.jsx`, `src/App.jsx`, `src/styles/mobile-revamp.css`):**
  - Keep `.mobile-treemap-shell` natively vertically scrollable (`overflow-y: auto; touch-action: pan-y pinch-zoom`) at `1x` zoom; gate `d3.zoom()` so normal wheel and single-finger scroll pass through until `scale > 1.01` or multi-touch pinch.
  - Never render a blocking `.map-sheet-scrim` or full bottom sheet automatically on a mobile wallet tap. Show the non-blocking `.mobile-selected-dock` quick bar and open `<SelectedNodeCard />` + `.map-sheet-scrim` only when the user explicitly taps **Details** (`isMobileInspectOpen === true`).
- **4-Theme Parity & Explicit Button Ink:** Every UI or canvas change must support all 4 active skins (`dark` = Observatory, `kcal-red` = Nixie Lab, `ghost-blue` = Synthwave HUD, `light` = Studio Industrial in `src/styles/theme-skins.css` and `src/theme/holderPalettes.js`), plus `:is(.app-root.theme-light, ...)` rules in `src/styles/feature-polish.css`. Always set explicit text and muted kicker colors on custom `<button>` components across dark and light skins instead of relying on `color: inherit`.

## CSS Stacking, Popovers & Accessibility Guardrails
- **Never nest `position: fixed` popovers inside `backdrop-filter` or `overflow` containers:** `.app-shell-bar` uses `backdrop-filter` + `overflow-y: hidden`, which traps and clips `position: fixed` children. Render menus/popouts (like `.app-shell-more-menu`) outside `.app-shell-bar` as direct siblings inside `.app-root`.
- **Modal Backdrop Z-Index Layering:** Keep full-canvas modal backdrops (`.transfers-modal-backdrop`, `.analytics-modal-backdrop`) at `z-index: 30–32` — strictly below `.header` (`z-index: 40`) — so `.header-settings-popout` renders above open modals for live theme/display switching.
- **Keep native `<button>` roles:** Do not override `<button>` with `role="menuitem"` inside `.app-shell-more-menu`; tests and screen readers rely on button roles (`Open export presets`, `Open diagnostics panel`).
- **Sticky/Fixed Offsets:** When computing modal top offsets (e.g., `TransactionsModal` `--transfers-modal-top-offset`), sum `.saturn-trade-banner`, `.header`, and `.app-shell-bar` heights.

## Data, Canvas & Test Guardrails
- **Canvas2D JSDOM Safety:** Guard optional 2D context methods (`quadraticCurveTo`, `roundRect`, `closePath`, `setLineDash`, `clip`, `save`, `restore`, `fillRect`) in `BubbleMap.jsx` and `MobileTreemapMap.jsx` so minimal canvas mocks never throw.
- **KCAL Gas Fees & 30d Activity:** Respect `eventKind` / `includeGasFees` defaults in transaction filters and keep `SparklineSvg` padded across the full trailing 30 UTC days (`fillDateGaps(data, 30)`).
- **Lazy Modal Fetches & `App.test.jsx`:** `App.test.jsx` throws on unhandled `fetch` URLs fired on mount. Keep secondary modal data fetches (e.g., `/analytics/tokens/:symbol/health` and `/flows`) lazy-on-open rather than firing eagerly on initial mount.
- **Saturn Trade Deep Link (`src/lib/saturnLinks.js`):** Point `"Swap on Saturn"` to `https://ops.saturnx.cc/trade?from=<selected>&to=<counterpart>` (`from=SOUL&to=KCAL` on `SOUL`, `from=KCAL&to=SOUL` on `KCAL`).
- **CSV Export Prefix:** Keep `"Direction","Counterparty","Address"` as the first 3 columns in `TRANSACTION_EXPORT_HEADERS` (`src/lib/walletTransactions.js`).
- **Environment & Windows Safety:** Windows PowerShell lacks `rg` (use `Select-String`), strips `--` in `npm run start:dev -- ...` (invoke `npx vite --port 3001 --host 127.0.0.1` directly), and can fail parallel `edit_file` calls on the same file (`user-mapped section open` — edit any single file sequentially). Always verify frontend edits with `npx vitest run`, `npm run lint`, and `npm run build`.
