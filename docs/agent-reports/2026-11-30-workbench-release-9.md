# Task: Publish Still Workbench preview 9

- Agent: Codex
- Time: 2026-11-30 Asia/Shanghai

## Done

- Published Windows x64 prerelease `v0.2372-workbench.9` from commit `e48906b2c53c08e095445e501a05bdbcae1abb98`.
- Uploaded the executable and its SHA-256 file. GitHub's asset digest matches the checked Windows build artifact.

## Files

- `.github/workflows/publish-workbench-preview.yml` on `agent/codex/publish-workbench-nine`
- `docs/release-notes/workbench-preview-9.md`

## Checks

- Windows build and native workbench and tray smoke passed in run 46307081721. The full frontend regression step failed.
- Publishing run 46333892231 succeeded after a direct CLI upload returned HTTP 401.
- Published executable SHA-256 is `80d06e5eb1ece9fa452da349d15f8fea03ab0a45a892ce1b0da20d394f589dec`.

## Handoff

- Release: https://github.com/grumpchen/Still/releases/tag/v0.2372-workbench.9
- Proxy: https://gh-proxy.com/https://github.com/grumpchen/Still/releases/download/v0.2372-workbench.9/ver0.2372-workbench.9.exe
