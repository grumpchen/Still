# Task: Apps bounds and favorite removal

- Agent: Codex
- Time: 2026-12-01T21:04:15+08:00

## Done
- Sanitized off-canvas or transient Apps panel geometry to native supported bounds. Out-of-range panels are hidden until valid again; failed presentations clear their cached geometry, and a successful presentation clears the stale error banner.
- Favorites edit mode now shows a one-click × for saved app shortcuts and favorited installed apps. While the removal click settles, related launch/remove controls are guarded against double-click side effects.

## Files
- `still-desktop/src/domain/appPanel.ts`
- `still-desktop/src/AppsWidget.tsx`
- `still-desktop/src/WorkspaceDock.tsx`
- `still-desktop/src/WorkspaceCanvas.tsx`
- `still-desktop/src/PresetTray.tsx`
- `still-desktop/src/canvas.css`
- `still-desktop/src/localization.tsx`

## Checks
- `pnpm check` — passed.
- `git diff --check` — passed.
- Native Windows UI was not available for a live reproduction.

## Handoff
- Favorite removal is available after choosing Favorites → Edit favorites. No release was created.
