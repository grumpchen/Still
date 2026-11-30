# Task: Refresh existing Still prerelease

- Agent: Codex
- Time: 2026-11-30T21:50:44+08:00

## Done
- Prepared the existing `v0.2372-workbench.14` prerelease for an in-place asset and notes update, retaining its tag.
- Added a manual update path to the Windows release workflow so the existing preview can be rebuilt from the current source branch and its same-named EXE can be replaced.
- Registered both Windows media-control commands in the local UI capability manifest.
- Updated Preview 14 with the latest Windows x64 executable and release notes, including the Group minimize/grid changes and Now Playing controls.

## Files
- `.github/workflows/windows-release.yml`
- `still-desktop/src-tauri/build.rs`
- `still-desktop/src-tauri/capabilities/main.json`
- `still-desktop/src-tauri/src/media_controls.rs`

## Checks
- `git diff --check` passed.
- Initial full Windows build run `46427581614` exposed an inaccessible `windows_future::Async` import. Its full frontend suite also had six failures: five stale source/UI assertions and one Node heap exhaustion in the overview shortcut test. The current Windows release workflow uses focused checks and skips the two native window fixtures that require desktop geometry.
- First focused release run `46429916413` passed TypeScript and focused frontend checks, then exposed the private async module import; the unnecessary imports were removed.
- Release run `46430589765` passed TypeScript, focused frontend tests, Rust tests, and Windows x64 build; it updated the existing release successfully.
- Verified the published asset at `https://github.com/grumpchen/Still/releases/download/v0.2372-workbench.14/ver0.2372-workbench.14.exe`, size 23,562,240 bytes, SHA-256 `b785ff9f226823be76d5e8307a61c8da7da796616d305d739981495ddef5508e`.

## Handoff
- Existing release refreshed in place; tag remains `v0.2372-workbench.14`. Live Windows GUI behavior was not tested.
