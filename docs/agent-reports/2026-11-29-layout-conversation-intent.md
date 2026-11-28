# Task: Resolve layout requests in conversation

- Agent: Codex
- Time: 2026-11-29T07:30:58+08:00

## Done

- Pass layout follow-ups to the provider with their conversation history.
- Open the existing layout preview when the provider returns an explicitly typed layout that passes local validation. Apply remains a separate user action.
- Pass unscoped edit requests through to the provider. Continue chat when speculative app discovery fails.
- Trim widget details when regular workspace context exceeds the native request byte limit.

## Files

- still-desktop/src/AssistantPanel.tsx
- still-desktop/src/domain/assistant.ts
- still-desktop/src/platform/assistantInstalledApps.ts

## Checks

- TypeScript and 77 targeted tests passed. The provider mock verified an indirect follow-up and explicit Apply.

## Handoff

- Pushed on the existing Workbench branch. The change is scoped to layout proposals and unscoped edit handling. Live provider interpretation varies by model.
