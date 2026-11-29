# Task: Publish workbench preview 8

- Agent: Codex
- Time: 2026-11-29T17:30:00+08:00

## Done
- Published `v0.2372-workbench.8` from source commit `44bb432775908532a00df9666684803653d4473a` as a GitHub prerelease.
- Refreshed the release description to cover the Rules-in-Settings change and accurately describe workflow validation.
- Windows executable: `ver0.2372-workbench.8.exe` (23,454,720 bytes), SHA-256 `462c450121be8828a138f445a6ee014459696ea8b620c04ebfb3471d3f7c5436`.

## Files
- `.github/workflows/windows-release.yml`
- `docs/agent-reports/2026-11-29-workbench-release-8.md`

## Checks
- GitHub Actions run `46246904516` succeeded: TypeScript, focused frontend tests, Rust tests, Windows x64 executable build, checksum, and release upload.
- Two real-window fixture tests were skipped on the hosted runner; live Windows GUI behavior was not tested.
- Proxy download URL returned HTTP 200 to a HEAD request.

## Handoff
- Prerelease: `https://github.com/grumpchen/Still/releases/tag/v0.2372-workbench.8`.
- Proxy download: `https://gh-proxy.com/https://github.com/grumpchen/Still/releases/download/v0.2372-workbench.8/ver0.2372-workbench.8.exe`.
