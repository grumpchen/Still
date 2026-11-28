# Task: Long-term memory in regular chat

- Agent: Codex
- Time: 2026-11-28T20:19:26+08:00

## Done

- Regular chat saves direct requests to remember a preference or fact in the existing device memory store.
- The save runs locally and shows the saved text. Later conversations receive the saved context through the existing provider integration.
- The memory store spans workspaces and can be managed in AI settings.

## Files

- still-desktop/src/AssistantPanel.tsx
- still-desktop/src/domain/assistantMemory.ts
- still-desktop/tests/assistant-panel.test.mjs

## Checks

- TypeScript and 22 targeted checks passed, including saving and recalling a memory after Clear chat.

## Handoff

- This change adds explicit memory capture in regular chat. Experimental agent mode uses its existing memory approval flow. Memory is stored on the device.
