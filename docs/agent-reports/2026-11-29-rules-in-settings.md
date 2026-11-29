# Task: Move Rules into Settings

- Agent: Codex
- Time: 2026-11-29T17:16:21+08:00

## Done
- Removed the Rules button from the top bar and added a Rules tab in Settings.
- Routed AI requests to open or draft a rule through Settings, keeping the existing automation runner and panel.
- Kept the system tray option available on the Rules settings page.

## Files
- `still-desktop/src/App.tsx`

## Checks
- `git diff --check` passed.
- Tests/build not run; this was a focused UI navigation change.

## Handoff
- No release created.
