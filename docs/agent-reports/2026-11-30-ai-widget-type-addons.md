# Task: Widget type add-ons in Still AI and Console

- Agent: Codex
- Time: 2026-11-30T15:55:00+08:00

## Done

- Added structured list and set operations to Still AI and reused the Console's saved widget type settings.
- Added an All widgets scope switch to the Console type controls. Applying an add-on in this scope sets every supported type and its default. A later edit to a single type leaves the other types in place. Reapplying the all-widget setting updates every supported type again.
- The assistant uses the live catalog, checks compatibility and global availability, and reports the actual save result.

## Files

- `still-desktop/src/domain/widgetTypeAddons.ts`, `still-desktop/src/StillConsole.tsx`, `still-desktop/src/stillConsole.css`
- `still-desktop/src/AssistantPanel.tsx`, `still-desktop/src/useStillWorkbench.tsx`, `still-desktop/src/domain/assistant.ts`
- `still-desktop/src/domain/workbenchActions.ts`, `still-desktop/src/platform/workbenchOperations.ts`, `still-desktop/src-tauri/src/assistant_protocol.rs`
- Assistant, workbench, and Console regression checks

## Checks

- TypeScript passed. All 65 focused assistant and workbench tests passed.
- Chromium Console end-to-end check passed with mocked provider output. The check covered the AI receipt, saved settings after reload, a new Notes widget, and the All widgets scope with a per-type exception.
- Live DeepSeek and local Windows verification were unavailable.

## Handoff

- Branch `agent/codex/ai-widget-type-addons` includes the preceding Chrome popup and Files search updates.
- Windows CI can verify native assistant schema compilation. The branch has no release tag.
