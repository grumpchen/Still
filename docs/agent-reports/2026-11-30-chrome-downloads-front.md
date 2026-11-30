# Task: Chrome download popups and Files search

- Agent: Codex
- Time: 2026-11-30T15:45:00+08:00

## Done

- Added visible top-level popups owned by an attached Chrome window to the end of Still's native stacking order. Show and hide notifications refresh that order, including for popups that do not take focus.
- Moved the Files search field above the folder controls. The Search button and Enter submit the same search. The inline clear button and Escape cancel it.

## Files

- `still-desktop/src-tauri/src/app_panel.rs`, `still-desktop/src-tauri/src/native_panels.rs`
- `still-desktop/src/FilesWidget.tsx`, `still-desktop/src/canvas.css`
- Existing Files layout and search cancellation checks

## Checks

- TypeScript, Files layout check, and Chromium search cancellation check passed.
- Live Chrome download dialogs require Windows acceptance.

## Handoff

- Based on the branch used for Preview 12. This change is on `agent/codex/chrome-downloads-front`.
- Popup ordering applies to windows in the attached Chrome window's native ownership chain and from the same Chrome process.
