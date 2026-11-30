# Task: Retire the Tag Color Status widget

- Agent: Codex
- Time: 2026-11-30T16:20:00+08:00

## Done

- Removed the standalone widget, its renderer and control panel, and its entries in widget selection and AI action schemas.
- Skip legacy instances and shortcuts when loading workspaces, groups, presets, and saved layouts. Other widgets and layouts keep their own color tags, task statuses, and global plugin preferences.
- Console and Settings continue to manage the surviving plugin controls.

## Files

- Widget catalog, canvas, workspace and preset parsing
- Still AI frontend and native response protocol
- Settings plugin registry, localization, and affected regression checks

## Checks

- TypeScript and 81 focused frontend tests passed, including loading a legacy layout and preserving normal widget data.
- Windows native compilation was not run in the workspace.

## Handoff

- Branch `agent/codex/remove-tag-color-status` includes the prior sidebar workspace deletion changes.
- No release was published.
