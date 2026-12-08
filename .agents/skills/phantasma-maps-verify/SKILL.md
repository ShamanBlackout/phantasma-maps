---
name: phantasma-maps-verify
description: >-
  Run end-to-end verification for Phantasma Maps changes across frontend (phantasma-maps),
  backend (PhantasmaMaps-api), and real-browser desktop/mobile layout checks. Use after
  modifying API routes, database queries, canvas renderers, popovers, or mobile CSS.
---

# Phantasma Maps Verification Workflow

Run only the sections matching what you modified (or all three for cross-repo changes).

## 1. Backend Checks (`F:\PhantasmaRepositories\PhantasmaMaps-api`)

Run sequentially in PowerShell:

```powershell
Push-Location "F:\PhantasmaRepositories\PhantasmaMaps-api"
try {
  npm run check
  if ($LASTEXITCODE -eq 0) { npm test }
  if ($LASTEXITCODE -eq 0) { npm run build }
} finally { Pop-Location }
```

- If database indexes or SQL migrations were modified, also run `npm run verify:indexes`.
- After adding or modifying SQL queries in `src/db/`, run a read-only smoke query against `databasePool` using `node ./node_modules/tsx/dist/cli.mjs -e` wrapped in `(async () => { ... })()` (closing the pool in `finally`) to catch missing columns or schema mismatches that mocked unit tests hide.

## 2. Frontend Checks (`f:\PhantasmaRepositories\phantasma-maps`)

Run all three checks:

```powershell
npx vitest run
npm run lint
npm run build
```

## 3. Real-Browser UI & Mobile Sanity Check (For CSS / Layout / Canvas Edits)

JSDOM tests cannot detect `backdrop-filter` / `overflow` popover clipping or touch-scroll locks. When changing menus, popouts, modals, or mobile layout:

1. If no dev server is already running on port `3001`, start one directly (`npx vite --port 3001 --host 127.0.0.1`) in the background (avoid `npm run start:dev -- ...` in PowerShell). Prefer `http://localhost:3001/` when testing against a locally running API on port `3000` (if Vite had to fall back to `127.0.0.1:3002`, remember `127.0.0.1:3002` may be CORS-rejected by `localhost:3000`).
2. Invoke the `browser` subagent to verify:
   - **Desktop (~1280×800):**
     - **Before** opening `AnalyticsModal`, open `<SelectedNodeCard />` and verify `.wallet-intel-*` and `.stats-analytics-pill` styles are eagerly loaded (no unstyled browser buttons/plain text).
     - Test `StatsPanel` collapse/expand (`Collapse stats panel` → `Expand stats panel`), including exiting Focus Mode when clicking Expand.
     - Switch all 4 lenses (`Tier | Roles | Flow | Clusters`), verify zero label truncation in `.stats-lens-tabs` across dark and `Studio Industrial` (`light`) skins, click `More ▾`, open `AnalyticsModal`, and toggle Header Settings (`⚙`) *while the modal is open* for zero z-index occlusion.
   - **Mobile (390×844):** Confirm `.mobile-treemap-shell` scrolls vertically at `1x`, tapping a tile shows `.mobile-selected-dock` with **no** blocking `.map-sheet-scrim`, tapping `Details` opens `<SelectedNodeCard />`, clicking `button[aria-label="Close selected node card"]` (`×`) dismisses the sheet cleanly without `Escape`, and `AnalyticsModal` has zero horizontal page overflow (`scrollWidth <= innerWidth`).
3. Capture screenshots for evidence and stop any temporary Vite daemon cleanly (`manage_task kill`) when done. Never kill the user's externally running API or dev server processes.
