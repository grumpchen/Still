# Task: Delete workspaces from the sidebar

- Agent: Codex
- Time: 2026-11-30T16:10:00+08:00

## Done

- Added a row-specific delete button in the sidebar and in Console Workspaces. Both open a confirmation that names the target.
- Reused the same confirmation for the layout editor. Manual deletion respects the global Lock setting, saves before releasing native apps, and uses the existing app close preference.
- Deleting an inactive workspace keeps the active one. Deleting the active workspace selects another regular workspace or Library. Undo restores workspace data and course links.
- Dashboard and Library remain protected.

## Files

- `still-desktop/src/App.tsx`, `still-desktop/src/StillConsole.tsx`, `still-desktop/src/workbenchChrome.css`
- `still-desktop/src/domain/courseEnvironments.ts`
- `still-desktop/tests/e2e/course-environments.spec.ts`

## Checks

- TypeScript and five course environment unit tests passed.
- The focused Chromium flow passed confirmation cancellation, inactive deletion, course link cleanup, Undo, and active workspace fallback.
- Native window release was not exercised on Windows.

## Handoff

- Branch `agent/codex/workspace-delete` includes the preceding Mode and widget add-on changes.
- No release was published.
