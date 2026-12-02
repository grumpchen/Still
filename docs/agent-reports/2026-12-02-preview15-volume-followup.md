# Task: Fix Preview 15 volume follow-ups

- Agent: Codex
- Time: 2026-12-02 (Asia/Shanghai)

## Done
- Recover volume clarification from the immediate chat turn when the in-memory selection is unavailable. Execute recognized replies through the existing native volume command and show confirmation only after the command succeeds.

## Files
- Assistant panel, volume parser, regression checks and Preview 15 release notes.

## Checks
- Volume parser tests, TypeScript and git diff checks passed locally.

## Handoff
- Verify on Windows by asking to adjust the volume, reopening the assistant, replying “50”, and checking the OS volume. The original provider payload was unavailable.
