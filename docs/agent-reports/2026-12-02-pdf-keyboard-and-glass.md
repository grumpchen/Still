# Task: PDF calculations and light glass readability

- Agent: Codex
- Time: 2026-12-02 (Asia/Shanghai)

## Done
- Open the PDF calculation wheel with Ctrl+Tab after selecting numbers. Show the calculation in a small closable panel.
- Improve selected Files and Notes text on light wallpaper in liquid glass mode.

## Files
- still-desktop/src/PdfKeywordPreview.tsx
- still-desktop/src/App.tsx
- still-desktop/src/canvas.css

## Checks
- TypeScript check and volume tests passed. Windows desktop interaction and contrast need user verification.

## Handoff
- Ctrl+Tab is handled while focus is inside the PDF preview. Verify the native WebView delivers this keyboard shortcut.
