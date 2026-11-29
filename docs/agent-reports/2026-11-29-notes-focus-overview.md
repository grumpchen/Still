# Task: Notes, Focus, and workspace map polish

- Agent: Codex
- Time: 2026-11-29 16:29 Asia/Shanghai

## Done
- Centered the Focus and Clock duration picker in large widgets and anchored the action buttons to the bottom with a comfortable inset. Kept the action row compact.
- Replaced the Notes editor's green glass-theme text treatment with dark neutral text on a soft light writing surface.
- Fixed the workspace map toggle listener to listen on `window`, matching the event dispatch target.

## Files
- `still-desktop/src/canvas.css`
- `still-desktop/src/WorkspaceCanvas.tsx`

## Checks
- `git diff --check` passed.
- Automated tests and desktop visual checks were not run.

## Handoff
- No release was created. Verify the centered picker and inset bottom actions in a large widget, and click the workspace map shortcut in the desktop app.
