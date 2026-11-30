# Task: Modes menu and overlapping controls

- Agent: Codex
- Time: 2026-11-30T16:02:00+08:00

## Done

- Replaced the top bar's native Mode dropdown with a themed, anchored menu. The current mode has a check mark, and the list supports keyboard navigation and light dismissal.
- Opened Modes management as a native modal dialog so it appears in front of Console and restores keyboard focus on close.
- Replaced the separate mode deletion button with a cross on each removable row. Removal stays in the draft until Save modes.
- Dismissed widget Focus/Clock add-on panels on outside clicks, Escape, and when a dialog or the Mode menu obscures the workspace. These events only close the panel.

## Files

- `still-desktop/src/StudyModeMenu.tsx`, `still-desktop/src/StudyModeEditor.tsx`, `still-desktop/src/App.tsx`
- `still-desktop/src/WorkspaceCanvas.tsx`, `still-desktop/src/styles.css`, `still-desktop/src/topbarActivity.css`, `still-desktop/src/workbenchChrome.css`
- `still-desktop/tests/e2e/study-modes.spec.ts`

## Checks

- TypeScript passed.
- Both Study Modes Chromium flows passed. These covered selection by keyboard, persistence, deleting a mode from the draft, closing the Focus panel, modal layering, and restoring focus to Console.
- Inspected the Mode menu in standard light and dark Liquid Glass. Native Windows WebView behavior was not tested.

## Handoff

- Based on `agent/codex/ai-widget-type-addons`. No release was published for this change.
