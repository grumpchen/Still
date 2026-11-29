# Task: Set text sizes and open notes in the current widget

- Agent: Codex
- Time: 2026-11-29 Asia/Shanghai

## Done

- The Size control formats selected text and sets the default size when no text is selected.
- Notes Home opens saved text in the current widget. Opening a note owned by another widget adds a local copy.

## Files

- App.tsx, NotesWidget.tsx, and domain/noteFormatting.ts.

## Checks

- git diff --check passed. Desktop behavior awaits verification.

## Handoff

- A new Windows build is needed for the prerelease.
