# Task: Refresh existing Still prerelease

- Agent: Codex
- Time: 2026-11-30T21:34:47+08:00

## Done
- Prepared the existing `v0.2372-workbench.14` prerelease for an in-place asset and notes update, retaining its tag.
- Added a manual update path to the Windows release workflow so the existing preview can be rebuilt from the current source branch and its same-named EXE can be replaced.
- Fixed Windows media controls to import the `Async` trait through the public `windows_future::r#async` module and registered both commands in the local UI capability manifest.

## Files
- `.github/workflows/windows-release.yml`
- `still-desktop/src-tauri/build.rs`
- `still-desktop/src-tauri/capabilities/main.json`
- `still-desktop/src-tauri/src/media_controls.rs`

## Checks
- `git diff --check` passed.
- Initial full Windows build run `46427581614` exposed the `windows_future::Async` import error. Its full frontend suite also had six failures: five stale source/UI assertions and one Node heap exhaustion in the overview shortcut test. The current Windows release workflow uses focused checks and skips the two native window fixtures that require desktop geometry.
- Replacement EXE not yet built or uploaded.

## Handoff
- Push this branch, dispatch `Windows prerelease` with target tag `v0.2372-workbench.14`, and confirm focused checks/build succeed before replacing that release's asset.
