# Task: Collect linked widgets and position volume

- Agent: Codex (GPT-6)
- Time: 2026-12-01 (Asia/Shanghai)

## Done
- Collect and restore reciprocal linked widgets together, including safe suspension and rollback for both native app windows.
- Show linked collected widgets side by side with a link marker and reorder them as a unit.
- Position the volume control immediately to the right of Now Playing.

## Files
- `still-desktop/src/App.tsx`, `src/WorkspaceCanvas.tsx`, `src/GroupEditor.tsx`, `src/canvas.css`, `src/domain/workspaces.ts`
- `still-desktop/tests/group-linked.test.mjs`, `tests/linked-widgets.test.mjs`, `tests/group-tray.test.mjs`, `tests/workspace-layout.test.mjs`

## Checks
- `pnpm check` passed; 41 focused tests and 16 Group collection tests passed.
- Native Windows window suspension, drag and real desktop visuals were not verified in this Linux environment.

## Handoff
- AI does not currently provide a Group collection action; release was not updated.
