# Task: Update Preview 14 release

- Agent: Codex
- Time: 2026-12-01T19:36:00+08:00

## Done
- Updated Preview 14 notes for Group app recovery, collapsed width, and Group link permission.
- Added the Group and external URL permission tests to the Windows release workflow.
- Updated the existing Preview 14 release with the latest Favorites, AI setting, and app-panel fixes; no new tag or release was created.
- Added a regression test for the Favorites edit-mode selection state and refreshed the Preview 14 checksum.

## Files
- `.github/workflows/windows-release.yml`
- `docs/release-notes/workbench-preview-14.md`

## Checks
- `pnpm check`: passed.
- Focused Group, link, app-panel, layout, and Favorites tests: 64 passed.
- Windows workflow `46642040353` passed TypeScript, focused frontend tests, Rust tests, Windows executable build, and release upload.
- Official asset and ghfast proxy downloaded to the same SHA-256: `e8b039fc7a1951993e8e954b166b01e3cb832b088f7f1cc462aba304abcffae9`.
- `pnpm check`: passed; release frontend suite: 173 passed after correcting the controlled Favorites edit-mode test harness.
- Windows workflow `46653438990` passed TypeScript, focused frontend tests, Rust tests, Windows executable build, and release upload.
- Refreshed Preview 14 asset SHA-256: `db4c95d78b17d04bb5f317a3559fd8802c673db16749f6a5ace650019a1eb52c`.

## Handoff
- Existing `v0.2372-workbench.14` prerelease asset and release notes updated from `agent/codex/refresh-preview14-superset` at commit `c516e4f22b55eb2bebb915bf944978096f038d73`. Tag pointer stayed unchanged. Windows GUI behavior was not manually tested.
