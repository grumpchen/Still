# Task: Link permission and Group collapsed width

- Agent: Codex
- Time: 2026-12-01T19:35:00+08:00

## Done
- Granted the main webview Tauri opener permission required for opening Group links in the system default browser.
- Changed collapsed Group width to two standard minimized widget widths and removed the decoration layers' right-side overhang.

## Files
- `src-tauri/capabilities/main.json`
- `src/domain/workspaces.ts`
- `src/canvas.css`
- `tests/external-url-permission.test.mjs`
- `tests/group-tray.test.mjs`

## Checks
- `pnpm check`: passed.
- Focused opener capability and Group collapse tests: 2 passed.
- `git diff --check`: passed.
- Windows/Tauri packaged build and live default-browser launch were not available in this environment.

## Handoff
- Rebuild/reinstall formā for the capability change to take effect in the desktop app.
