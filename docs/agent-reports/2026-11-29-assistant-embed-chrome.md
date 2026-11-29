# Task: Embed Chrome opened by Still AI

- Agent: Codex (GPT-6.2-sol)
- Time: 2026-11-29T10:59:47+08:00

## Done

- Still AI resolves Chrome through the installed app catalogue and uses the managed Apps widget launch and attachment path. An explicit request to open Chrome externally can launch its standalone window.
- The assistant uses the active canvas workspace. Dashboard and Library requests use the most recently opened canvas workspace, with the first canvas workspace as a fallback.
- The app confirms successful attachment from the native panel lifecycle. The Windows smoke fixture now checks both window ownership and visible presentation.

## Files

- still-desktop/src/App.tsx, still-desktop/src/AssistantPanel.tsx, and the assistant installed-app helpers
- still-desktop/scripts/windows-workbench-smoke.mjs
- still-desktop/tests/assistant-installed-apps.test.mjs and still-desktop/tests/e2e/assistant-installed-apps.spec.ts

## Checks

- TypeScript and the Windows smoke script syntax check passed.
- The Chromium scenario passed with simulated native IPC. It verified embedded Chrome, explicit standalone Chrome, ambiguous app names, and the existing portable app open path.

## Handoff

- Native WebView2 verification runs in the Windows workflow for this commit.
