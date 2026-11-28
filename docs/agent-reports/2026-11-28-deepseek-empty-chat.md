# Task: Recover from empty DeepSeek chat replies

- Agent: Codex
- Time: 2026-11-28T20:22:21+08:00

## Done

- Give DeepSeek an example of a valid greeting in JSON mode.
- Retry once in plain text when the regular chat endpoint returns a blank completion. Preserve the current message, conversation, and study mode. The retry returns chat text and has no action proposals.
- Explain when both formats return no text.

## Files

- still-desktop/src-tauri/src/assistant.rs
- still-desktop/src-tauri/src/assistant_protocol.rs

## Checks

- `git diff --check` passed. The Windows workflow checks the native protocol using a simulated blank greeting and plain text recovery.

## Handoff

- The recovery applies to the regular DeepSeek chat route. The experimental agent tool loop has a separate provider route. Live DeepSeek behavior requires a configured model and API key.
