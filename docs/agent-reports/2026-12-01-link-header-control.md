# Task: Show link control on widget header

- Agent: Codex (GPT-6)
- Time: 2026-12-01 (Asia/Shanghai)

## Done
- Show a link button on the widget header while linking or linked; one click cancels link mode or unlinks both widgets.
- Keep the same control available when a linked widget is minimized.

## Files
- `still-desktop/src/WorkspaceCanvas.tsx`, `still-desktop/src/canvas.css`, `still-desktop/tests/workspace-layout.test.mjs`

## Checks
- `pnpm check` passed.
- Focused drag-to-link, header unlink, and minimized unlink tests passed.

## Handoff
- No release updated; Windows visual verification not run in this Linux environment.
