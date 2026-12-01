# Task: AI fast execution setting

- Agent: Codex
- Time: 2026-12-01T20:51:39+08:00

## Done
- Added a General Settings toggle for AI fast execution, persisted with workspace state and defaulting to off.
- With the toggle off, supported direct workbench requests, including Favorites commands, go through the normal assistant/model flow. Enabling it restores the direct path.
- Added English and Chinese labels and descriptions.

## Files
- `still-desktop/src/App.tsx`
- `still-desktop/src/GeneralSettings.tsx`
- `still-desktop/src/domain/workspaces.ts`
- `still-desktop/src/localization.tsx`
- `docs/agent-reports/2026-12-01-ai-clear-favorites.md`

## Checks
- `pnpm check` — passed.
- `git diff --check` — passed.
- Frontend tests not run.

## Handoff
- The toggle is under Settings → General → AI assistant. It defaults off for existing and new state files.
