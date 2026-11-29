# Task: Notes, Focus, and workspace map polish

- Agent: Codex
- Time: 2026-11-29 16:29 Asia/Shanghai

## Done
- Constrained and vertically centered the Focus and Clock timer controls in large widgets. Increased the picker breathing room and kept the action row compact.
- Replaced the Notes editor's green glass-theme text treatment with dark neutral text on a soft light writing surface.
- Fixed the workspace map toggle listener to listen on `window`, matching the event dispatch target.

## Files
- `still-desktop/src/canvas.css`
- `still-desktop/src/WorkspaceCanvas.tsx`

## Checks
- `git diff --check` passed.
- Automated tests and desktop visual checks were not run.

## Handoff
- No release was created. Verify Focus appearance at large widget sizes and click the workspace map shortcut in the desktop app.
