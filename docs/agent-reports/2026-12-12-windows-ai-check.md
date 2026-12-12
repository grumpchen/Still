# Task: Preview 17 Windows AI verification

- Agent: Codex
- Time: 2026-12-12T00:38:00+00:00

## Done
- Added isolated Windows WebView2 smoke checks based on release commit feddc12288a00925b4830915d557eb00940e1fad. No product UI or deployment changes.

## Files
- .github/workflows/windows-ai-check.yml
- still-desktop/scripts/windows-ai-check.mjs

## Checks
- Node syntax and git patch whitespace checks passed. Windows evidence pending.

## Handoff
- A missing audio endpoint or absent GitHub Actions credential skips only its corresponding operation. Manual creation is a control, not evidence of a model call.

## Instrumented rerun
- Emit scoped annotations for each result. Verify Flash IPC responses in live mode, use a clearly labeled synthetic provider only when unavailable, and check the application receipt and persisted widget identity after reload.
- Verify missing-volume clarification and native dispatch. An unavailable endpoint must produce a visible error. With an endpoint, require actual writes and readback at 10 and 100 before restoration.
- The test selectors, synthetic provider, and no-endpoint branch passed in a temporary Linux Chromium harness with simulated Tauri commands and updater. This does not count as native or live-model evidence.
