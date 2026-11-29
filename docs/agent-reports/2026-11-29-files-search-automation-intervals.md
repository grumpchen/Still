# Task: Keep Files search in place and extend repeating rules

- Agent: Codex
- Time: 2026-11-29 Asia/Shanghai

## Done

- Files uses the same search field for the current folder and all folders, with a clear control alongside it.
- Saved layout rules support fixed intervals from 15 seconds to 24 hours, using the existing scheduler and execution receipts.
- Chat click and file-open triggers wait for an available turn when the assistant is busy.

## Files

- FilesWidget.tsx, canvas.css, AutomationPanel.tsx, AssistantPanel.tsx, and the automation rule and runner modules.

## Checks

- git diff --check passed. Runtime behavior remains unverified.

## Handoff

- Windows CI runs on the feature branch. A new build is needed for the prerelease.
