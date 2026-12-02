# Task: Update Preview 14 AI and Console integration

- Agent: Codex
- Time: 2026-12-02T10:10:00+08:00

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
- Windows release workflow run 46791685648: succeeded (TypeScript check, 216 focused frontend tests, Rust tests, Windows executable build, and upload).
- `git diff --check`: passed before publishing.

## Handoff
- Native app content can be inspected through a shared screenshot, but native app click and typing actions are not wired into AI yet.
- Updated existing release `v0.2372-workbench.14` without changing its tag.
- Asset: `ver0.2372-workbench.14.exe` (25,012,736 bytes).
- Windows x64 SHA-256: `ac542285574b70e6ef75504b6d076a52feece15f8ecd10b25e32574ce21ff27d`.
