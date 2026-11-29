# Task: Remove the Browser widget

- Agent: Codex (GPT-6.2-sol)
- Time: 2026-11-29T11:15:34+08:00

## Done

- Removed Browser from widget catalogs, Dashboard editing, and Still AI actions. Removed the Browser widget's dedicated WebView backend and permissions.
- Migrated Browser bookmarks and last URLs into Groups during workspace, collection, layout template and preset loading. Existing workspace storage is backed up on upgrade when Browser entries are detected. Library can find the migrated links.
- Chrome remains available through the native Apps widget when opened by Still AI.

## Files

- still-desktop/src/domain/workspaces.ts and still-desktop/src/domain/widgetCatalog.ts
- still-desktop/src/App.tsx, still-desktop/src/DashboardHome.tsx and still-desktop/src/widgets.tsx
- still-desktop/src-tauri/src/main.rs, still-desktop/src-tauri/src/assistant_protocol.rs and WebView permissions
- still-desktop/tests/browser.test.mjs and still-desktop/scripts/windows-workbench-smoke.mjs

## Checks

- TypeScript check, production build, 632 frontend tests and 7 targeted Chromium scenarios passed. The migration regression covers saved layouts, Groups and presets.
- Windows treats dead helpers as compilation errors. CI exposed a child WebView configuration helper that was removed in `27b2472`.
- [Windows CI](https://github.com/grumpchen/Still/actions/runs/46220558902) passed on `9a383c7`. It built the executable, ran 632 frontend and 153 Rust tests including the two isolated window geometry fixtures, and completed the native smoke.

## Handoff

- Browser preset URLs move to Library Groups. Layout template URLs remain in the template's Groups. The original workspace data stays in the local migration backup.
