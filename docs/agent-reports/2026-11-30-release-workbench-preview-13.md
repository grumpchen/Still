# Task: Prepare workbench preview 13 release

- Agent: Codex
- Time: 2026-11-30T16:19:00+08:00

## Done
- Prepared release notes covering every accumulated change since Preview 12.
- Preview 13 CI failed during Windows Rust test compilation because a popup-scan vector type was unspecified; no executable was published.

## Files
- `.github/workflows/windows-release.yml`
- `docs/release-notes/workbench-preview-14.md`

## Checks
- `pnpm check` passed.
- The release workflow's 103 focused frontend tests passed locally.
- TypeScript and all 103 focused frontend tests passed locally and in Preview 13 CI.

## Handoff
- The Rust compile issue was fixed for Preview 14. That release passed CI and includes the Windows x64 executable; its SHA-256 is recorded in the GitHub release notes.
