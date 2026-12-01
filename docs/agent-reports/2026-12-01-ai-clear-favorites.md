# Task: AI clear Favorites

- Agent: Codex
- Time: 2026-12-01T20:45:25+08:00

## Done
- Added a direct fast path for explicit requests to clear all Favorites, including the reported “remove all items in favourite list” phrasing.
- The action clears favorite widget types and saved Apps entries. It preserves other saved widget shortcuts, add-on settings, and widget lock states, and reports the counts changed.
- Added the favorite clearing function and separate intent detection so this request bypasses the model's add-on removal interpretation.

## Files
- `still-desktop/src/App.tsx`
- `still-desktop/src/domain/assistantFavorites.ts`
- `still-desktop/src/domain/favoriteWidgets.ts`

## Checks
- `pnpm check` — passed.
- `git diff --check` — passed.
- Frontend tests not run.

## Handoff
- No release was created.
