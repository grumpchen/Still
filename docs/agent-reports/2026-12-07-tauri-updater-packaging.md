# Task: Tauri updater packaging

- Agent: Codex
- Time: 2026-12-07T15:16:41+08:00

## Done

- Matched the workflow to Tauri v2's NSIS output. The manifest references the installer EXE and uses its adjacent signature.
- Added a manual workflow mode that saves the signed installer, signature, and manifest as a run artifact. Publishing must be selected explicitly on manual runs.

## Files

- `.github/workflows/windows-release.yml`
- `still-desktop/docs/updater.md`

## Checks

- Ran the workflow's PowerShell manifest step with sample installer and signature files. Verified the copied installer hash, manifest version, signature, and release URL.
- Confirmed the configured updater public key matches the saved public key.

## Handoff

- A real signed release and an upgrade from the first updater-enabled installer to a newer version still need end-to-end verification on Windows.
