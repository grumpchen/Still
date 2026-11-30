# Task: Prevent widget overlap

- Agent: Codex
- Time: 2026-11-30T16:16:00+08:00

## Done

- Added the No overlap toggle to the top bar with persisted state.
- Enabling the mode separates existing overlapping cards in canvas workspaces and prioritizes locked cards during that cleanup. Pointer and keyboard placement retain the last valid position when a candidate collides.
- New, restored, and programmatically repositioned canvas cards use the shared collision check. The scrollable canvas can expand to keep separated cards reachable, including after the toggle is turned off.
- Dashboard and Library use their existing layout behavior.

## Files

- `still-desktop/src/domain/widgetOverlap.ts`, `still-desktop/src/domain/workspaces.ts`
- `still-desktop/src/App.tsx`, `still-desktop/src/WorkspaceCanvas.tsx`, `still-desktop/src/workbenchChrome.css`
- `still-desktop/tests/e2e/widget-overlap.spec.ts`

## Checks

- TypeScript passed. A focused Chromium test passed existing overlap cleanup, pointer move and resize collision handling, reload persistence, and free stacking after turning the mode off.
- Native Windows app panels were not tested.

## Handoff

- Branch `agent/codex/prevent-widget-overlap` includes the previous Tag Color Status removal.
- No release was published.
