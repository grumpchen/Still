# Task: Follow the current PDF page with Still AI

- Agent: Codex (GPT-6.2-sol)
- Time: 2026-11-29T10:28:05+08:00

## Done

- An explicit AI command or the Files AI menu starts automatic summaries for the selected PDF. Still checks the visible page every five seconds and reuses each result during the session.
- A summary panel shows the current page result and Stop. Closing the PDF ends the session. Checks skip hidden and offscreen viewers, and only one request runs at a time within a session.
- The selected API provider receives a bounded excerpt from only the visible PDF page. AI replies are used only as display text.

## Files

- still-desktop/src/PdfPageSummary.tsx
- still-desktop/src/FilesWidget.tsx and still-desktop/src/PdfKeywordPreview.tsx
- still-desktop/src/useStillWorkbench.tsx and Files view command helpers
- still-desktop/tests/e2e/pdf-page-summary.spec.ts

## Checks

- TypeScript passed.
- Three Chromium tests passed, including starting with the requested chat wording, scrolling from page 1 to page 2, skipping an unchanged page and stopping. The provider was simulated.

## Handoff

- Monitoring targets the current PDF preview in Files. It is a session in the open app and uses an API model.
