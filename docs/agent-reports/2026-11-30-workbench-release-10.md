# Task: Publish Still Workbench preview 10

- Agent: Codex
- Time: 2026-11-30 Asia/Shanghai

## Done

- Published Windows x64 prerelease `v0.2372-workbench.10` from `c3b1a30ac0bfe1e46edccb1ab37e68c5105c4d81`.
- Verified that the release tag targets the tested commit and that the executable and SHA-256 file are uploaded.

## Files

- `.github/workflows/publish-workbench-preview.yml` on `agent/codex/publish-workbench-ten`
- `docs/release-notes/workbench-preview-10.md`

## Checks

- Windows run 46338529193 built the executable and passed native workbench and tray automation smoke tests. Its full frontend regression process ran out of JavaScript heap.
- Publishing run 46339245744 verified the Windows artifact checksum and published both release assets.
- Published executable SHA-256 is `c7b752a88ec34b921078d756b23a363b77e01f6fc403fca08fad6198c5534459`.

## Handoff

- https://github.com/grumpchen/Still/releases/tag/v0.2372-workbench.10
- https://gh-proxy.com/https://github.com/grumpchen/Still/releases/download/v0.2372-workbench.10/ver0.2372-workbench.10.exe
