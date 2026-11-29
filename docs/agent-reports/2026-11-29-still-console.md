# Task: Still Console

- Agent: Luna
- Time: 2026-11-29T15:39:18+00:00 (UTC)

## Done
- Added a single Console entry to the top bar with AI, Widgets, Workspaces, and Plugins sections. Widgets opens to a two-pane inspector with widget add-ons, color/task status, startup behavior, lock/pin, sticky-note, and Locate controls.
- Added workspace switching/creation/renaming, saved layout access, append/replace selection, and layout rename/copy/delete controls.
- Added persistent global plugin switches. Disabled add-ons keep their stored per-widget values; runtime controls and behavior respect the global switch. Task Status defaults off for existing and new profiles.
- Added Color Tag counts and a Browse tagged widgets action.
- Exposed Still AI activity (`busy`, repeating/watch state) and a stop callback through `AssistantPanel.onActivityChange`; Console shows the activity and can stop repeat/watch.
- Added the provided System Volume control to the top bar and included the native permission patch supplied by the coordinator.

## Files
- `still-desktop/src/StillConsole.tsx`, `stillConsole.css`
- `still-desktop/src/App.tsx`, `AssistantPanel.tsx`, `WorkspaceCanvas.tsx`
- `still-desktop/src/domain/workspaces.ts`
- System volume changes from the coordinator are in their own cherry-picked commits.

## Checks
- `pnpm check` — passed.
- `pnpm build` — passed; Vite reported the existing large-chunk advisory.
- `git diff --check` — passed.
- Native Windows build not run by this agent.

## Handoff
- Work is on `agent/luna/console`. Coordinator can mount `TopbarActivity` using App state `assistantActivity` and setter `setAssistantActivity`; pass the Console activity prop and activity will include a `stop()` callback that cancels the active repeat/watch loop.
- Console content currently uses the existing modal shell; the coordinator can convert it into the approved movable panel during integration without changing the Console component API.
