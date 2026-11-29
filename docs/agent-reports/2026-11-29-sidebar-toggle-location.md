# Task: Move sidebar toggle beside workspace title

- Agent: Codex
- Time: 2026-11-29 16:45 Asia/Shanghai

## Done
- Removed the text Show/Hide sidebar control from the right side of the top bar.
- Added an accessible sidebar icon immediately beside the workspace title, including Daily, course workspaces, and Library.
- Made the icon pin the sidebar open or close it; hover reveal remains temporary. A pinned sidebar stays open when switching workspaces.

## Files
- `still-desktop/src/App.tsx`
- `still-desktop/src/canvas.css`
- `still-desktop/src/styles.css`

## Checks
- `git diff --check` passed.
- Automated tests and desktop visual checks were not run.

## Handoff
- No release was created. Verify the icon and pinned behavior in each workspace type in the desktop app.
