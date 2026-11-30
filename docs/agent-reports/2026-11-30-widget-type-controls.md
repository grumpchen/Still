# Task: Widget type controls and shared appearance

- Agent: Codex with Luna
- Time: 2026-11-30 Asia/Shanghai

## Done

- Added Widgets → By type in Console. Clock, Lock, Pin to Front, and Notes sticky mode apply to the selected type and become defaults for new widgets. Individual changes remain available in the workspace view. Notes contents, task statuses, and color tags are preserved by the bulk controls.
- Dashboard modules with a Clock add-on open the existing timer through their header. Saved layouts apply their saved add-on settings.
- Fixed Console switch geometry with a separate visible track and thumb and a native checkbox underneath. Grouped the settings rows and made the controls usable by keyboard.
- Integrated Luna's neutral shared theme and compact top-bar volume slider with fill, focus styling, and one-click mute.

## Files

- `still-desktop/src/domain/widgetTypeAddons.ts`, `workspaces.ts`, and `App.tsx`
- `still-desktop/src/StillConsole.tsx`, `DashboardHome.tsx`, and shared styles
- `still-desktop/src/SystemVolume.tsx` and `systemVolume.css`
- `still-desktop/tests/e2e/console.spec.ts` and `topbar-activity.spec.ts`

## Checks

- TypeScript and the production build passed.
- Focused Chromium checks verified type-wide Notes Clock changes, a reload, newly created Notes, the Dashboard module timer, keyboard switch control, volume adjustment with mocked Windows IPC, and one-click mute. Screenshots checked Liquid Glass light at 680 px and dark at 1240 px.
- The older Dashboard test expects the pre-existing `sidebar-hidden` startup class. Native audio hardware was unavailable.

## Handoff

- The requested apple-design package was unavailable. The scoped redesign followed familiar macOS controls and Still's local UI guidance.
- No release was published.
