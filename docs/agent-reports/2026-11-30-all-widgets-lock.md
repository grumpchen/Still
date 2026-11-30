# Task: Lock all widgets by type scope

- Agent: Codex
- Time: 2026-11-30T16:52:00+08:00

## Done
- All widgets Lock now means every eligible widget is actually locked, not only that its Lock add-on is present.
- Enabling the switch locks existing widgets across workspaces and remains the default for new widgets.
- If a widget is individually unlocked, the All widgets switch shows a mixed state. Turning it on locks that widget again.
- Removed the obsolete Preview 13 release-notes draft after preparing Preview 14 notes.

## Files
- `still-desktop/src/domain/widgetTypeAddons.ts`
- `still-desktop/src/StillConsole.tsx`
- `still-desktop/tests/widget-type-addons.test.mjs`
- `still-desktop/tests/e2e/console.spec.ts`
- `docs/release-notes/workbench-preview-14.md`

## Checks
- `pnpm check` passed.
- The focused widget add-on domain test passed.
- Chromium Playwright test `All widgets Lock locks every existing widget and relocks widgets unlocked individually` passed.

## Handoff
- Committed and pushed on `agent/codex/prevent-widget-overlap`. This change has not been added to a new release.
