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

1. Start the dev server directly (`npx vite --port 3001 --host 127.0.0.1`) in the background (avoid `npm run start:dev -- ...` in PowerShell).
2. Invoke the `browser` subagent to open `http://127.0.0.1:3001/` and verify:
   - **Desktop (~1280×800):** Click `More ▾` (unclipped dropdown opening `Exports`/`Diagnostics`), confirm Orbital Radar nodes render cleanly, open `AnalyticsModal` (via `.app-shell-bar` and `StatsPanel` pills), toggle the header Settings (`⚙`) popover *while the modal is open* to confirm zero z-index occlusion, and spot-check contrast across all 4 skins (`Observatory`, `Nixie Lab`, `Synthwave HUD`, `Studio Industrial`).
   - **Mobile (390×844):** Confirm `.mobile-treemap-shell` scrolls vertically at `1x`, tapping a tile shows `.mobile-selected-dock` with **no** blocking `.map-sheet-scrim`, `Details` opens `<SelectedNodeCard />`, and `AnalyticsModal` has zero horizontal page overflow (`scrollWidth <= innerWidth`).
3. Capture screenshots for evidence and stop the temporary Vite daemon cleanly (`manage_task kill`) when done. Never kill the user's externally running API process on port `3000`.
