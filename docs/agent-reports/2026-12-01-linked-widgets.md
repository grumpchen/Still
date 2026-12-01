# Task: Link widgets and native window visibility

- Agent: Codex (GPT-6)
- Time: 2026-12-01T17:00:00+08:00 (approximate)

## Done
- Added a widget add-on to link two widgets on any side; moving, resizing, minimizing and restoring preserve their connection. Saved links survive restart and workspace duplication.
- Hide native app windows while the Console is open and while an expanded sidebar covers the window; restore them when clear.
- Temporarily hide the Plugins tab in Settings without changing installed plugins or saved settings.
- Expose widget link state to the assistant and synchronize assistant minimize/restore actions.

## Files
- `still-desktop/src/WorkspaceCanvas.tsx`, `src/domain/widgetLinks.ts`, `src/domain/workspaces.ts`, `src/domain/assistant.ts`
- `still-desktop/src/AppsWidget.tsx`, `src/domain/appPanel.ts`, `src/App.tsx`, `src/canvas.css`, `src/Icon.tsx`
- `still-desktop/tests/linked-widgets.test.mjs`, `tests/workspace-layout.test.mjs`

## Checks
- `pnpm check` passed.
- Linked widget, app panel, assistant and workspace layout tests: 92 passed.
- Windows native behavior not tested; environment is Linux.

## Handoff
- AI cannot yet create or remove a link. Cross-workspace transfer and snap-layout placement of linked widgets are blocked to avoid separating them.
- No release was published.
