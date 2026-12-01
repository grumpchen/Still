# Task: Update Preview 14 release

- Agent: Codex
- Time: 2026-12-01T19:36:00+08:00

## Done
- Updated Preview 14 notes for Group app recovery, collapsed width, and Group link permission.
- Added the Group and external URL permission tests to the Windows release workflow.

## Files
- `.github/workflows/windows-release.yml`
- `docs/release-notes/workbench-preview-14.md`

## Checks
- `pnpm check`: passed.
- Focused Group, link, app-panel, layout, and Favorites tests: 64 passed.
- Windows workflow `46642040353` passed TypeScript, focused frontend tests, Rust tests, Windows executable build, and release upload.
- Official asset and ghfast proxy downloaded to the same SHA-256: `e8b039fc7a1951993e8e954b166b01e3cb832b088f7f1cc462aba304abcffae9`.

## Handoff
- Existing `v0.2372-workbench.14` prerelease updated from `agent/codex/refresh-preview14-superset` at commit `4f465766b084d9c296fdbcaa791037adf8885703`. Windows GUI behavior was not manually tested.
