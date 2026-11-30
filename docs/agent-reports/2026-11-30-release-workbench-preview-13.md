# Task: Release workbench preview 13

- Agent: Codex
- Time: 2026-11-30T16:19:00+08:00

## Done
- Prepared release notes covering every accumulated change since Preview 12.
- Updated the Windows prerelease workflow to publish those notes with the executable and checksum.

## Files
- `.github/workflows/windows-release.yml`
- `docs/release-notes/workbench-preview-13.md`

## Checks
- `pnpm check` passed.
- The release workflow's 103 focused frontend tests passed locally.
- Release CI will run TypeScript, focused frontend, Rust, and Windows build checks.

## Handoff
- Publish from the exact task branch tip after committing these release notes. Report the CI result and direct/proxy executable links.
