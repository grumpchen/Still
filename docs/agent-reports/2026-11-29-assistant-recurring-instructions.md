# Task: Run general Still AI instructions from timers and workspace events

- Agent: Codex (GPT-6.2-sol)
- Time: 2026-11-29T10:36:15+08:00

## Done

- Chat accepts recurrence phrasing such as “Check my work every five seconds.” It sends the instruction immediately and repeats it using the current workspace context.
- Chat can also watch a named widget or control for a click, or watch a named widget or Files item for opening. An armed event listener makes no provider calls while it waits.
- A single automatic instruction can run in a workspace session. Scheduled ticks skip in-flight requests, composer drafts, and pending reviews. The Stop repeating button prevents new runs.
- Scheduled instructions reuse the normal assistant request and action path. The transcript uses the existing saved message count limit while repetition is active.

## Files

- still-desktop/src/AssistantPanel.tsx
- still-desktop/src/domain/assistantRepeat.ts
- still-desktop/src/assistant.css
- still-desktop/tests/e2e/assistant-mock.spec.ts

## Checks

- Production build and targeted assistant unit tests passed.
- Four Chromium scenarios passed with simulated provider responses. They covered a five-second interval, no overlap, fresh workspace context, stopping, a named control click with the AI sidebar closed, restoring a widget, and opening a named file in Files.

## Handoff

- The trigger belongs to the current workspace session and stays armed with the AI sidebar closed. Switching workspaces or clearing chat ends it. A request already running can finish after stopping.
