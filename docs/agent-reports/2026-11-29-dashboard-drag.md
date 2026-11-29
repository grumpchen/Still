# Task: Smooth Dashboard dragging and placement in empty space

- Agent: Codex (GPT-6.2-sol)
- Time: 2026-11-29T10:52:19+08:00

## Done

- The dragged card follows the pointer through a frame-scheduled style update. The grid commits a reorder on release, with an insertion marker during the gesture.
- Dropping in empty space stores a card's position and prevents it from covering other cards. Cancel restores the previous layout and Done saves the positions. The editor provides extra room under the last row for a drop.
- Saved Dashboard layouts can carry positioned geometry. The Dashboard can scroll horizontally if it is reopened in a window smaller than a positioned layout.
- Updated the earlier AI request-limit test to check the instruction after removal of any trigger phrase. The Windows run for the preceding commit found the stale assertion.

## Files

- still-desktop/src/DashboardHome.tsx, still-desktop/src/useDashboardDrag.ts, and still-desktop/src/styles.css
- still-desktop/src/domain/workspaces.ts and still-desktop/src/platform/workbenchOperations.ts
- still-desktop/tests/e2e/dashboard-edit-layout.spec.ts

## Checks

- TypeScript, the production web build, 15 focused layout tests, and six assistant sidebar tests passed.
- Chromium verified steady sibling positions during a drag, placement in empty space, Cancel, Done, and persistence after reload. Other targeted browser checks covered resize, reorder, Browser modules, and saved layouts.

## Handoff

- Dashboard drop targets use the existing grid order until a card is freely positioned. A freely positioned layout uses card coordinates.
