# Task: Continue Still AI conversations across workspace actions

- Agent: Codex with Luna
- Time: 2026-11-29T07:53:38+08:00

## Done

- Repaired the outbound history so action receipts and follow-up assistant messages stay in a valid user and assistant sequence. Kept the on-device transcript intact.
- Budgeted implicit context by UTF-8 bytes and retained layout geometry, selected study sources and operation references when omitting large widget content.
- Shared the last focused widget and visible Files metadata and the observed PDF page. Ordinary follow-ups receive display names. File requests can use the relative paths required by the existing operations.
- Shared the still-valid layout preview with the next turn and recorded successful Apply in the transcript. The current geometry and existing action executor remain authoritative.
- Luna implemented the assistant's progress and action feedback in a separate worktree.

## Files

- AssistantPanel.tsx, domain/assistant.ts, and the Rust assistant request protocol
- Visible PDF and Files context in PdfKeywordPreview.tsx, platform/currentFilesView.ts, and useStillWorkbench.tsx
- Relevant frontend unit and Chromium end-to-end tests

## Checks

- TypeScript, Vite production build and all 636 frontend tests passed with TZ=Asia/Shanghai.
- Four Chromium AI tests passed. They covered ordinary chat, text and PDF view context, AI Command exclusion and Undo, and chat-driven refinement, application and saving of a layout. The layout test asserted its coordinates in the real persisted workspace.
- The UTC full test run reached 634 of 635 tests. The existing course environment test crossed midnight and exposed a same-weekday-only limit in dueCourseEnvironmentOccurrences. Its sources were unchanged.
- The additional Chromium set passed five checks including PDF citations, scheduled layout rules and recovery. Two capture cases timed out waiting for the Quick note entry in the Find action dialog. The same timeout reproduced on the starting commit.
- Windows Actions run 46203907022 built the candidate executable at 249f7ae. Rust, embedded-window geometry, resizing and native workbench smoke passed. The first attempt reported two existing course-environment failures near midnight UTC, and the second attempt on the same commit passed the Windows frontend suite.

## Handoff

- The integration baseline was the current candidate e3b52ff because it contains unreleased PDF and conversational fixes. Main is untouched.
- Provider tests use simulated responses. Live DeepSeek comparison requires a configured test provider.
