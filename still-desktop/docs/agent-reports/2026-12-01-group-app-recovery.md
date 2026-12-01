# Task: Group app recovery

- Agent: Codex
- Time: 2026-12-01T19:34:27+08:00

## Done
- When restoring a collected Apps widget, formā now passes its saved app grant to native recovery.
- If the per-window collection marker is unavailable, recovery looks for an exact executable match among unclaimed external windows. It only auto-attaches a unique match; ambiguous matches still require explicit selection.
- No AI action applies to this native recovery behavior.

## Files
- `still-desktop/src/AppsWidget.tsx`
- `still-desktop/src/platform/appPanel.ts`
- `still-desktop/src-tauri/src/app_panel.rs`
- `still-desktop/tests/group-tray.test.mjs`

## Checks
- `pnpm check`: passed.
- Focused Group/native recovery tests: 4 passed.
- `git diff --check`: passed.
- Native Rust compilation and Windows app-window behavior were not verified because Cargo and the Windows toolchain are unavailable in this environment.
- Broader test run also showed existing failures: Chrome profile-picker presentation timeout and Group collapsed-width assertion (expected 204, actual 400).

## Handoff
- Recovery by executable is conservative: it requires a unique unclaimed match; otherwise the user must attach the intended window explicitly.
