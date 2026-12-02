# Task: Restore the PDF number calculation wheel

- Agent: Codex
- Time: 2026-12-02 (Asia/Shanghai)

## Done
- Recovered the right-button gesture and operation positions from 31cfe4d.
- Restored the wheel in the current Files PDF preview. It keeps the existing selection, includes the number under the pointer, and displays the expression and result in the preview toolbar.

## Files
- still-desktop/src/PdfKeywordPreview.tsx
- still-desktop/src/canvas.css

## Checks
- TypeScript and git diff checks passed.

## Handoff
- Verify with a selectable-text PDF on Windows. No release update was made for this commit.
