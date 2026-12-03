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

## 2. Frontend Checks (`f:\PhantasmaRepositories\phantasma-maps`)

Run all three checks:

```powershell
npx vitest run
npm run lint
npm run build
```

## 3. Real-Browser UI & Mobile Sanity Check (For CSS / Layout / Canvas Edits)

JSDOM tests cannot detect `backdrop-filter` / `overflow` popover clipping or touch-scroll locks. When changing menus, popouts, modals, or mobile layout:

1. Start the dev server (`npm run start:dev`) cleanly in the background.
2. Invoke the `browser` subagent to open `http://localhost:5173` and verify:
   - **Desktop (~1280×800):** Click `More tools` (`More ▾`) and confirm the dropdown is visible above the canvas/header (not clipped), opens `Exports` and `Diagnostics`, and Orbital Radar nodes render without circular bubble overlap.
   - **Mobile (390×844):** Confirm the treemap tiles render inside `.mobile-treemap-shell`, vertical scrolling moves cleanly down the page, tapping a tile shows `.mobile-selected-dock` with **no** blocking `.map-sheet-scrim`, tapping another tile switches selection immediately, and opening `Details` reveals `<SelectedNodeCard />`.
3. Capture screenshots for evidence and stop the dev server when done.
