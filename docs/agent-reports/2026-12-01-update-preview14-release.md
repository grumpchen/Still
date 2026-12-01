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
- Native Windows build and release asset verification are pending the workflow.

## Handoff
- Update the existing `v0.2372-workbench.14` prerelease from `agent/codex/refresh-preview14-superset`; verify official and proxy asset hashes before sharing.
