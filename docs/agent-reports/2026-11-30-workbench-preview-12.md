# Task: Workbench Preview 12
- Agent: Codex
- Time: 2026-11-30T15:20:00+08:00

## Done
- Restored Preview 9 visual treatment for the top bar and its controls only; kept functional changes intact.
- Restored the slim Segoe UI font treatment, improved contrast for layout options, and gave minimized widgets the brushed metal texture.
- Restored the complete widget add-on catalog in the per-widget-type controls, including Color Tags and Task Status alongside Clock, Lock, and Pin to Front.
- Added a safe empty-list default for the assistant's optional workspace list.
- Updated outdated test expectations for shared AI chat storage, inline Files search clearing, and minimized-widget persistence.
- Created release tag `v0.2372-workbench.12`; the initial tagged run stopped at stale test expectations, which have now been corrected for rerun.

## Files
- `still-desktop/src/workbenchChrome.css`
- `still-desktop/src/canvas.css`
- `still-desktop/src/domain/widgetTypeAddons.ts`
- `still-desktop/src/stillConsole.css`
- `still-desktop/src/AssistantPanel.tsx`
- `still-desktop/tests/e2e/console.spec.ts`
- `still-desktop/tests/files-browse-layout.test.mjs`
- `still-desktop/tests/assistant-panel.test.mjs`
- `still-desktop/tests/minimize.test.mjs`
- `docs/release-notes/workbench-preview-12.md`

## Checks
- `pnpm check`: passed.
- `pnpm build`: passed (Vite reported its usual large-chunk advisory).
- Focused Playwright test for type-wide widget add-ons: passed.
- Windows build workflow `46371176722`: TypeScript, Rust tests, geometry fixtures, Windows executable build, workbench smoke, and tray automation smoke passed. The broad frontend regression test step failed on sidebar markup assertions; this is recorded for follow-up.
- Initial Windows prerelease workflow `46373361277`: focused tests caught stale assertions for inline Files search, shared AI history, and minimized persistence; these expectations are corrected and the 103 focused tests pass locally.
- Windows prerelease rerun: pending.

## Handoff
- Source branch: `agent/codex/preview-nine-chrome`
- Visual/UI source commit: `fea95fc0fa9b785c178f2ef9e3140e44b37411d0`
- Release tag: `v0.2372-workbench.12`
- Update this report with the final prerelease workflow result and download URL after publication.
