# Task: Agent screenshots

- Agent: Codex
- Time: 2026-12-07T16:00:00+08:00 (approximate)

## Done
- Send a selected widget screenshot with the current agent request when sharing is enabled.
- Capture the workspace when the model invokes workspace inspection and no screenshot has been sent.
- Encode images for Gemini, OpenAI-compatible providers, and ChatGPT. Reject image requests for DeepSeek.
- Reset the image on a separate clarification turn and report capture failures.

## Files
- `still-desktop/src/AssistantPanel.tsx` and `still-desktop/src/platform/assistant.ts`
- `still-desktop/src-tauri/src/assistant_agent_protocol.rs` and `chatgpt_responses.rs`
- `still-desktop/tests/assistant-agent-adapter.test.mjs`

## Checks
- TypeScript check passed.
- Agent adapter suite passed (13 tests).
- Rust tests for Gemini/OpenAI/DeepSeek and ChatGPT image payloads passed.

## Handoff
- Full Assistant panel regression suite and Windows UI screenshot flows need further work. Preview 17 remains unpublished.
