# Task: Fix release Rust compile check

- Agent: Codex
- Time: 2026-11-30T16:25:00+08:00

## Done
- Fixed Windows Rust type inference for the Chrome popup enumeration buffer after Preview 13 CI failed.
- Prepared Preview 14 to include the full accumulated release notes and rerun the Windows release workflow.

## Files
- `still-desktop/src-tauri/src/app_panel.rs`
- `docs/release-notes/workbench-preview-13.md`

## Checks
- The failed Windows workflow passed TypeScript and all 103 focused frontend tests; Rust test compilation failed at `app_panel.rs` due to an unspecified `Vec` element type.
- `pnpm check` passed locally after the type annotation.
- Preview 14 Windows CI passed TypeScript, all 103 focused frontend tests, Rust tests, Windows executable build, checksum preparation, and prerelease upload.
- Downloaded the published executable and independently verified SHA-256 `394569a0b131c5018f008b0d5e1051d98961fc3fda0ca76b4f6841bde949e136`.

## Handoff
- Preview 13 tag remains recorded with a failed CI run and no release asset. Preview 14 is published as the corrected release.
