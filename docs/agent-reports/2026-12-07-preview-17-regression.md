# Task: Preview 17 regression fixes

- Agent: Codex
- Time: 2026-12-07T15:44:25+08:00

## Done
- Restricted canvas-only inspection to canvas data.
- Updated three existing checks to reflect current Favorites, Files selection, and native app restore behavior.
- Updated the Assistant panel harness and mode-instruction check to use the current agent request.

## Files
- `still-desktop/src/domain/assistantTools.ts`
- `still-desktop/tests/canvas-add-tool-menu.test.mjs`
- `still-desktop/tests/files-browse-layout.test.mjs`
- `still-desktop/tests/group-tray.test.mjs`

## Checks
- Assistant tools, Add Tool, Files layout, and Group tray checks passed (43 tests).
- The mode-instruction panel check passed with the agent protocol. The remaining Assistant panel suite still fails.

## Handoff
- Assistant panel tests still need migration to the current agent protocol. Preview 17 has not been published.
