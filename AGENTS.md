# Phantasma Maps — Frontend Workspace Rules

## Architecture & Visualization Invariants
- **Desktop vs. Mobile Canvas (`src/components/BubbleMap.jsx`):**
  - Desktop (`!isMobileViewport`) renders the **Concentric Orbital Radar + Tactical Polygon Nodes** (`src/graph/orbitalLayout.js`). Do not revert desktop nodes to circular bubble maps.
  - Mobile (`isMobileViewport === true`) delegates to **Finviz-style Treemap + Transfer Flow Overlay** (`src/components/MobileTreemapMap.jsx`, `src/graph/treemapLayout.js`).
- **Mobile Touch Scrolling & Selection (`src/components/MobileTreemapMap.jsx`, `src/App.jsx`, `src/styles/mobile-revamp.css`):**
  - Keep `.mobile-treemap-shell` natively vertically scrollable (`overflow-y: auto; touch-action: pan-y pinch-zoom`) at `1x` zoom; gate `d3.zoom()` so normal wheel and single-finger scroll pass through until `scale > 1.01` or multi-touch pinch.
  - Never render a blocking `.map-sheet-scrim` or full bottom sheet automatically on a mobile wallet tap. Show the non-blocking `.mobile-selected-dock` quick bar and open `<SelectedNodeCard />` + `.map-sheet-scrim` only when the user explicitly taps **Details** (`isMobileInspectOpen === true`).
- **4-Theme Parity:** Every UI or canvas change must support all 4 themes (`dark`, `kcal-red`, `ghost-blue`, `light` in `src/styles/theme-skins.css` and `src/theme/holderPalettes.js`), plus `:is(.app-root.theme-light, ...)` rules in `src/styles/feature-polish.css`.

## CSS Stacking, Popovers & Accessibility Guardrails
- **Never nest `position: fixed` popovers inside `backdrop-filter` or `overflow` containers:** `.app-shell-bar` uses `backdrop-filter` + `overflow-y: hidden`, which traps and clips `position: fixed` children. Render menus/popouts (like `.app-shell-more-menu`) outside `.app-shell-bar` as direct siblings inside `.app-root`.
- **Keep native `<button>` roles:** Do not override `<button>` with `role="menuitem"` inside `.app-shell-more-menu`; tests and screen readers rely on button roles (`Open export presets`, `Open diagnostics panel`).
- **Sticky/Fixed Offsets:** When computing modal top offsets (e.g., `TransactionsModal` `--transfers-modal-top-offset`), sum `.saturn-trade-banner`, `.header`, and `.app-shell-bar` heights.

## Data, Canvas & Test Guardrails
- **Canvas2D JSDOM Safety:** Guard optional 2D context methods (`quadraticCurveTo`, `roundRect`, `closePath`, `setLineDash`, `clip`, `save`, `restore`, `fillRect`) in `BubbleMap.jsx` and `MobileTreemapMap.jsx` so minimal canvas mocks never throw.
- **KCAL Gas Fees & 30d Activity:** Respect `eventKind` / `includeGasFees` defaults in transaction filters and keep `SparklineSvg` padded across the full trailing 30 UTC days (`fillDateGaps(data, 30)`).
- **CSV Export Prefix:** Keep `"Direction","Counterparty","Address"` as the first 3 columns in `TRANSACTION_EXPORT_HEADERS` (`src/lib/walletTransactions.js`).
- **Environment:** Windows PowerShell lacks `rg`; use `Select-String`. Always verify frontend edits with `npx vitest run`, `npm run lint`, and `npm run build`.
