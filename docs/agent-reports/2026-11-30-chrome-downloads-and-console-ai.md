# Task: Verify attached Chrome Downloads and add Console AI controls

- Agent: Codex
- Time: 2026-11-30 Asia/Shanghai

## Done

- Replayed the exact Workbench Preview 9 Windows executable on GitHub Actions. Ctrl+J and Chrome's Downloads menu both opened Download history in the same visible attached Chrome window. The first attempt hit Chrome onboarding. After seeding the test profile past onboarding, the current browser title was Download history.
- Console AI edits persistent instructions for the active mode, exposes the existing Still AI model, provider, permissions and memory settings, and shows and stops the active repeat or trigger. Chat keeps its existing shared sidebar.
- The managed-window attachment implementation had no production change.

## Files

- `still-desktop/src/StillConsole.tsx`, `AssistantPanel.tsx`, `App.tsx`, and `stillConsole.css`
- `still-desktop/tests/e2e/console.spec.ts`
- `still-desktop/scripts/windows-chrome-downloads-smoke.ps1` and the opt-in native replay workflow

## Checks

- Six Chromium Console and Assistant tests passed. The Console test verified that the assistant provider received saved instructions and that the Console stopped the same live automation. The provider was mocked.
- TypeScript, Vite build, and two mode tests passed. Light at 600 px and Liquid Glass Dark at 1240 px were inspected.
- Windows Preview 9 replay 46336606698 passed the shortcut, Chrome menu, and attached window identity checks. The Console AI candidate's Windows build is 46336296223.

## Handoff

- The reported Downloads failure was not reproduced in the normal Chrome tabbed window after onboarding. A user-provided failing entry point or screenshot would identify a different Chrome surface.
- No release was published.
