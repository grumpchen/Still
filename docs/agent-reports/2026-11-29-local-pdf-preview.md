# Task: Restore local PDF preview in Files

- Agent: Codex (GPT-6.2-sol)
- Time: 2026-11-29T10:20:26+08:00

## Done

- Files passes the selected PDF Blob directly to PDF.js. The renderer reads its bytes locally and avoids a blob URL fetch blocked by the desktop content security policy.
- Added a browser check with a policy that blocks blob fetches. Extended the Windows smoke fixture to open a PDF from the native Files inbox and detect numbers.

## Files

- still-desktop/src/FilesWidget.tsx
- still-desktop/src/PdfKeywordPreview.tsx
- still-desktop/tests/e2e/pdf-citations-presets.spec.ts
- still-desktop/scripts/windows-workbench-smoke.mjs

## Checks

- TypeScript, the production web build, the Windows smoke script syntax check, and eight focused unit tests passed.
- Preview 6 reproduced Failed to fetch in Chromium with blob fetches blocked. The same policy passed the PDF citations and number detection checks on the fix. The current Files context browser test also passed.
- Windows Actions run 46215331684 passed the build and native smoke, including preview and number detection in Files.

## Handoff

- Based on the workbench branch containing Preview 6 because it contains the affected Files viewer. The trial PDF-specific summary mode was reverted at the user’s direction.
