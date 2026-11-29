# Task: Honor bounded repeats in Still AI chat

- Agent: Codex
- Time: 2026-11-29 Asia/Shanghai

## Done

- Chat recognizes interval and duration together, including abbreviated units.
- Bounded requests start after their first interval and stop after the scheduled window.
- Unreadable cadence on common change requests is reported before the one-off action path.

## Files

- AssistantPanel.tsx and domain/assistantRepeat.ts.

## Checks

- The reported prompt parsed as 15,000 ms for 60,000 ms.
- git diff --check passed. Live scheduler behavior awaits verification.

## Handoff

- This is chat repeat behavior. Saved automation rules retain their existing action set.
