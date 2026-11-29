# Task: Add a sidebar auto-collapse setting

- Agent: Codex
- Time: 2026-11-29 Asia/Shanghai

## Done

- Added a saved General setting for sidebar auto-collapse, enabled by default.
- Automatic mode uses the left edge and hides the manual button. Manual mode shows the button and disables hover behavior.

## Files

- App.tsx, GeneralSettings.tsx, localization.tsx, and domain/workspaces.ts.

## Checks

- git diff --check passed. Desktop interaction remains unverified.

## Handoff

- A fresh Windows build is needed for the prerelease.
