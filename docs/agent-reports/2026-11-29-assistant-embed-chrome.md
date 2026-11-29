# Task: Embed Chrome opened by Still AI

- Agent: Codex (GPT-6.2-sol)
- Time: 2026-11-29T10:59:47+08:00

## Done

- Still AI resolves Chrome through the installed app catalogue and uses the managed Apps widget launch and attachment path. An explicit request to open Chrome externally can launch its standalone window.
- The assistant uses the active canvas workspace. Dashboard and Library requests use the most recently opened canvas workspace, with the first canvas workspace as a fallback.
- The app reports successful attachment from the native panel lifecycle. AI-opened Chrome starts at the canvas left edge so its minimum width fits on the 1024 px Windows smoke display.

## Files

- still-desktop/src/App.tsx, still-desktop/src/AssistantPanel.tsx, and the assistant installed-app helpers
- still-desktop/scripts/windows-workbench-smoke.mjs
- still-desktop/tests/assistant-installed-apps.test.mjs and still-desktop/tests/e2e/assistant-installed-apps.spec.ts

## Checks

- TypeScript and the Windows smoke script syntax check passed.
- The Chromium scenario passed with simulated native IPC at 1024 × 768. It checked the left-edge placement, embedded Chrome, explicit standalone Chrome, ambiguous app names, and the portable app open path.
- The [exact-artifact Windows replay](https://github.com/grumpchen/Still/actions/runs/46220588834) verified native window identity, a visible Chrome panel after left alignment, downloaded-app launch, and one-time rule execution while hidden to tray.

- [Windows CI](https://github.com/grumpchen/Still/actions/runs/46220558902) passed on `9a383c7`. The new executable showed the real Chrome window inside the Design workspace automatically, with no drag or resize step in the smoke.

## Handoff

- Earlier Windows runs surfaced the UI-thread stall and a 17 px overhang of Chrome’s native window. `3aec988` queued native refreshes on blocking workers. `9a383c7` removed the initial horizontal inset.
