# Task: Update Preview 14 AI and Console integration

- Agent: Codex
- Time: 2026-12-02T09:56:36+08:00

## Done
- Added AI link/unlink support for regular workspace widgets, including attached Apps widgets, and exposed linked state to workspace inspection.
- Removed the app-panel restrictions on moving attached Apps widgets between regular workspaces.
- Added AI control of Console global plugin switches without overwriting individual widget settings.
- Extended the provider action schema and Rust validation for widget linking, added the new assistant and workbench tests to Windows release CI, and corrected Preview 14 release notes.
- Updated the existing Preview 14 release; no new tag or version is planned.

## Files
- Assistant, app panel linking, provider schema, Console workbench, localization, and regression tests under `still-desktop/`.
- `.github/workflows/windows-release.yml`
- `docs/release-notes/workbench-preview-14.md`

## Checks
- `pnpm check`: passed.
- Windows workflow frontend test command: 216 passed.
- `git diff --check`: passed.
- Rust tests and Windows executable build: delegated to the Windows release workflow; pending.

## Handoff
- Native app content can be inspected through a shared screenshot, but native app click and typing actions are not wired into AI yet.
- After CI succeeds, verify the existing `v0.2372-workbench.14` release has the overwritten EXE and updated SHA-256; keep the tag unchanged.
