# Task: Share Still AI across workspaces

- Agent: Codex
- Time: 2026-11-29 Asia/Shanghai

## Done

- Still AI uses a single mounted panel and shared local transcript.
- Existing workspace messages seed the shared transcript within its existing size limit.
- Workspace switches clear pending actions, workspace attachments, and live repeats tied to the workspace that was left.

## Files

- App.tsx, AssistantPanel.tsx, domain/assistantChat.ts, and localization.tsx.

## Checks

- git diff --check passed. Desktop and provider checks remain pending.

## Handoff

- A fresh Windows build is needed for the prerelease.
