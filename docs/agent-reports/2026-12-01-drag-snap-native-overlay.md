# Task: Drag snap links and native overlay priority

- Agent: Codex (GPT-6)
- Time: 2026-12-01 (Asia/Shanghai)

## Done
- Replaced the link selection dialog with an armed drag-to-edge interaction, snapping on all four sides while retaining the position along the edge. Either widget can be dragged and Escape cancels link mode.
- Hide a native app window when it overlaps an open widget add-on menu or expanded Apps/Favorites dock; restore it when clear.
- Retained linked positions on save, resize, minimize/restore, and assistant layout validation.

## Files
- `still-desktop/src/WorkspaceCanvas.tsx`, `src/WorkspaceDock.tsx`, `src/AppsWidget.tsx`
- `still-desktop/src/domain/widgetLinks.ts`, `src/domain/workspaces.ts`, `src/domain/assistant.ts`
- `still-desktop/tests/workspace-layout.test.mjs`, `tests/linked-widgets.test.mjs`, `tests/apps-widget-present.test.mjs`

## Checks
- `pnpm check` passed; focused widget linking, UI gesture, app overlay and Favorites tests passed.
- Windows native overlay and actual Firefox behavior not verified in this Linux environment.

## Handoff
- AI can minimize/restore linked widgets but does not create or remove links; no release updated.
