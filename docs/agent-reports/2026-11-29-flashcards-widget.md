# Task: Add standalone Flashcards widget

- Agent: Codex
- Time: 2026-11-29 17:12 Asia/Shanghai

## Done
- Added Flashcards as a regular movable, resizable workspace widget. It reviews saved decks, selects a source Notes page, and can request AI generated cards from that page.
- Kept existing decks in workspace storage and Notes widget data. Saving a deck opens or adds the standalone Flashcards widget; deleting a deck updates its stored copies.
- Removed the old Notes header add-on entry for Flashcards.
- Removed sidebar shortcuts for Notes Home, Quick note, Add to calendar, and Plan study sessions. Notes Home remains inside Notes; removed the Windowed/fullscreen control from the sidebar.

## Files
- `still-desktop/src/FlashcardsWidget.tsx`
- `still-desktop/src/FlashcardsPlugin.tsx` (removed)
- `still-desktop/src/WorkspaceCanvas.tsx`
- `still-desktop/src/widgets.tsx`
- `still-desktop/src/domain/widgetCatalog.ts`
- `still-desktop/src/domain/widgetAddons.ts`
- `still-desktop/src/AssistantPanel.tsx`
- `still-desktop/src/App.tsx`
- `still-desktop/src/localization.tsx`
- `still-desktop/src/styles.css`

## Checks
- `git diff --check` passed.
- Automated tests and desktop visual checks were not run.

## Handoff
- No release was created. Verify adding Flashcards from the widget tray, generating and reviewing a deck from Notes, and opening the widget through Still AI.
