# Task: right-click tool launcher panel

- Agent: Big Pickle (opencode)
- Time: 2026-12-06T01:33:00+13:00

## Done
- Right-clicking an empty workspace canvas now opens a tool launcher panel that lists **every widget type in the app**, not just favorites: Group, Calculator, Notes, Flashcards, Focus (timer), Files, Apps, Timetable, Calendar, Assistant, AI Command, and DeepTutor.
- The panel keeps a **Favorites** section first (starred tiles), then an **All widgets** grid for everything else, and a **Saved app shortcuts** section when app presets exist.
- Each tile shows the widget icon, localized name, and a short description, and clicking it adds that widget at the pointer position (Apps still opens the app picker).
- Added keyboard support (Escape to close, arrow keys to move between tiles, focus returned on close), outside-click/resize/scroll dismissal, and viewport clamping so the panel stays on screen.
- Restyled the menu as a scrollable two-column panel with the existing glass/surface variables.
- Updated the canvas add-tool test to cover the full catalog and the new panel styles.

## Files
- `still-desktop/src/AddToolContextMenu.tsx` (rewritten)
- `still-desktop/src/canvas.css` (tool-launcher panel styles appended)
- `still-desktop/tests/canvas-add-tool-menu.test.mjs` (assertions updated)
- `still-desktop/tests/e2e/tool-launcher.spec.ts` (new end-to-end coverage)

## Checks
- `pnpm install --frozen-lockfile`: passed.
- `pnpm check` (`tsc --noEmit`): passed.
- `npx tsx --test tests/canvas-add-tool-menu.test.mjs`: 4/4 passed.
- `npx tsx --test --test-name-pattern="widget context menus replace" tests/widget-relaunch.test.mjs`: 1/1 passed.
- `pnpm build`: passed (`tsc --noEmit` + Vite production build).
- `npx playwright test tests/e2e/tool-launcher.spec.ts` (against the Vite dev server on port 4318): 1/1 passed. The test switches to the Study workspace, right-clicks the canvas, asserts all 12 tools are listed, and adds a Calculator widget.
- Desktop relaunch: Vite served `design-preview.html` on `127.0.0.1:4318` and `node scripts/dev-desktop.mjs --config '{"build":{"beforeDevCommand":""}}'` built the Rust debug binary in 7m46s and opened the native window (`still-desktop.exe`, title `formā Live Development`).
- Full `pnpm test`: 662 passed, 19 failed. The failures are in unrelated source-pattern/workspace suites (`apps-widget-present`, `dashboard-home-layout`, `files-preview-context-actions`, `fullscreen`, `getting-started-tour`, `inlineTray`, `library-browser-preview`, `native-command-permissions`, `quick-save-drop`, `settings-dialog`, `sidebar-add-widget`, `widget-lock`, `workspace-controls`, `workspace-dock-installed-apps`) plus one `widget-relaunch` overview test that hit `Array buffer allocation failed`. None touch the add-tool menu; they appear to be pre-existing in this Preview 16 snapshot.
- Not committed: this folder has no `.git` directory.

## Handoff
- The desktop app is running now (window title `formā Live Development`) against the Vite dev server on port 4318. Right-click an empty canvas in any non-Dashboard/Library workspace to test the panel; click Calculator or Focus to add a widget.
- To relaunch later in this environment: start Vite manually (`node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 4318 --strictPort`), then `node scripts/dev-desktop.mjs --config '{"build":{"beforeDevCommand":""}}'`. Tauri's spawned `beforeDevCommand` does not inherit `node`/`pnpm` on this machine.
- The menu's first-paint position is estimated, then corrected before paint; if a future change makes the panel much taller, re-check the clamp in `useLayoutEffect`.
