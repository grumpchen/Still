# Task: app favorites edit entry

- Agent: Codex
- Time: 2026-12-02T16:00:00+08:00 (Asia/Shanghai; approximate)

## Done
- Removed the always-visible star controls from installed app tiles.
- Added an Edit favorites / Done control to the Apps catalog header. In edit mode, apps show a plus control when not saved and an x control when already saved.
- Kept normal app tile clicks dedicated to launching the app.

## Files
- `still-desktop/src/WorkspaceDock.tsx`
- `still-desktop/src/canvas.css`

## Checks
- `pnpm check` — passed.
- `node --import tsx --test tests/favorites-edit-mode.test.mjs` — passed.
- A mistakenly broad `pnpm test -- --test-name-pattern=...` invocation ran the suite; unrelated existing failures included Chrome profile-picker, Dashboard route, Files context actions, fullscreen, and tutorial tests. The favorites edit-mode test passed.

## Handoff
- No release or main-branch update was performed. The change is on `agent/codex/preview15-volume` and ready for review.
