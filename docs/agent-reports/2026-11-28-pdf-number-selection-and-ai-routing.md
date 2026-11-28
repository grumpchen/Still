# Task: Restore PDF number selection and repair AI routing

- Agent: Codex
- Time: 2026-11-28T20:56:00+08:00

## Done

- Restored Detect numbers in the current Files PDF preview using the earlier numeric parser and the current PDF text layer. Click or Ctrl-click values and copy the selection.
- Route layout creation and brief corrections to canvas layout planning, with a smaller request and enough room in the history for a layout retry.
- Route interval requests to the built-in Rules capability response and display unsupported rule parser results directly.

## Files

- still-desktop/src/FilesWidget.tsx
- still-desktop/src/PdfKeywordPreview.tsx
- still-desktop/src/domain/pdfNumbers.ts
- still-desktop/src/AssistantPanel.tsx
- still-desktop/src/domain/assistant.ts
- still-desktop/src/useStillWorkbench.tsx

## Checks

- TypeScript, 85 targeted checks, and the Chromium PDF selection and citation flow passed.

## Handoff

- Detect numbers uses selectable PDF text. The original Calculation wheel and Calculation widget are separate features.
- Existing Rules support scheduled layout application and filing matching captured items. Tests exercised the frontend and Rules logic. Live provider and native Windows checks are separate.
