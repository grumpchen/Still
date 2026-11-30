# Task: Workbench Preview 12
- Agent: Codex
- Time: 2026-11-30T15:20:00+08:00

## Done
- Restored Preview 9 visual treatment for the top bar and its controls only; kept functional changes intact.
- Restored the slim Segoe UI font treatment, improved contrast for layout options, and gave minimized widgets the brushed metal texture.
- Restored the complete widget add-on catalog in the per-widget-type controls, including Color Tags and Task Status alongside Clock, Lock, and Pin to Front.
- Created release tag `v0.2372-workbench.12` at `fea95fc0fa9b785c178f2ef9e3140e44b37411d0`.

## Files
- `still-desktop/src/workbenchChrome.css`
- `still-desktop/src/canvas.css`
- `still-desktop/src/domain/widgetTypeAddons.ts`
- `still-desktop/src/stillConsole.css`
- `still-desktop/tests/e2e/console.spec.ts`
- `docs/release-notes/workbench-preview-12.md`

## Checks
- `pnpm check`: passed.
- `pnpm build`: passed (Vite reported its usual large-chunk advisory).
- Focused Playwright test for type-wide widget add-ons: passed.
- Windows build workflow `46371176722`: TypeScript, Rust tests, geometry fixtures, Windows executable build, workbench smoke, and tray automation smoke passed. The broad frontend regression test step failed on sidebar markup assertions; this is recorded for follow-up.
- Windows prerelease workflow `46373361277`: pending at report creation.

## Handoff
- Source branch: `agent/codex/preview-nine-chrome`
- Source commit: `fea95fc0fa9b785c178f2ef9e3140e44b37411d0`
- Release tag: `v0.2372-workbench.12`
- Update this report with the final prerelease workflow result and download URL after publication.
