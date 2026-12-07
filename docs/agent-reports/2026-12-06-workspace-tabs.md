# Task: browser-style workspace tabs

- Agent: Big Pickle (opencode)
- Time: 2026-12-06T17:16:08+13:00

## Done
- Added a browser-style **workspace tab strip** under the topbar, rendered from the non-dashboard workspaces (`navigationWorkspaces`). The active tab is visually raised, hover/inactive states are readable, and each tab shows a finished-timer dot.
- **New tab** (`+` button, sidebar New workspace, command palette, console, or `Ctrl+T`) creates an empty custom workspace immediately with an automatic unused name (`Workspace`, `Workspace 2`, … / `工作区`, `工作区 2`, …). No naming dialog or widget picker.
- **Close tab** (`×`, middle-click, `Ctrl+W`, sidebar remove, arrange remove, console delete) closes immediately without the delete confirmation modal. Closing runs `checkWorkspaceRemoval` first, so dashboard/library, the last remaining workspace, and locked widgets are still protected.
- **Reopen closed workspace** with `Ctrl+Shift+T`, restoring the tab at its previous position. The in-memory reopen stack holds the last 20 closed workspaces for the session.
- **Chrome-style tab dragging**: pointer dragging with a lifted ghost tab that follows the cursor, a dashed slot for the source tab, live reordering as the pointer crosses tab midpoints, and auto-scroll when dragging near the strip edges. This replaces the earlier HTML5 drag-and-drop, which had a heavy native drag image. The ghost clone is mounted inside the app shell so it keeps the real tab styling (surface, border, shadow) while it is dragged.
- **Smooth reorder animation**: tabs slide to their new positions with a transform FLIP animation; opening or closing a tab animates the remaining tabs' widths so the strip visibly squishes instead of jumping.
- **Tabs squish to make room**: each tab grows/shrinks between 204 px and 72 px, then the strip scrolls. The `+` button stays pinned outside the scrolling track. Drag-reorder writes back to `state.workspaces`, so the vertical sidebar workspace list updates in the same order.
- The built-in Library tab has no close button; Dashboard remains outside the strip.
- Added English and Chinese strings for the tab strip, close action, and created/closed/reopened notices.
- Restored the two previously stale `workspace-controls` assertions (reveal-zone `onPointerLeave`, multi-line `WorkspaceDock` props) so the suite matches the current source.
- **Overflow follow-up:** tabs now `flex: 0 1 auto` with `width: 204px; min-width: 72px; max-width: 224px`, so overflowing tabs shrink evenly like Chrome before the track scrolls. The `+` button is a `flex: none` sibling pinned outside the scrolling track, giving it a full-size, stable hitbox.
- **Topbar no longer covers the strip:** the fixed 44 px topbar became `height: auto; min-height: 44px` with `align-content: center`, so wrapped shortcut controls grow the bar and the tab strip flows below instead of the utility tools overlapping the `+`.
- **New/reopened tabs scroll into view:** a `pendingWorkspaceTabReveal` ref plus layout effect scrolls the track to the end after create/reopen, so the active tab is fully visible at overflow.
- **No black canvas on new tabs:** `.liquid-glass .canvas-viewport` now paints a uniform dark glass gradient selected from nine measured variants, instead of showing the near-transparent viewport over the dark wave wallpaper. Measured new-tab brightness rose from ~44.3 to ~52.7 with dark pixels dropping from ~40.7% to ~1.9%. The drag ghost is mounted inside `.canvas-app` so the scoped tab styles still apply.

## Files
- `still-desktop/src/App.tsx` — tab strip JSX, create/close/reopen/reorder handlers, pointer ghost drag with FLIP animation and auto-scroll, `Ctrl+T`/`Ctrl+Shift+T`/`Ctrl+W`, wiring for sidebar, palette, console, and arrange; `pendingWorkspaceTabReveal` plus layout-effect scroll-to-end for new/reopened tabs.
- `still-desktop/src/domain/workspaces.ts` — `nextWorkspaceTabName()` and `moveWorkspaceTabToIndex()`; the latter reorders visible tabs while leaving the Dashboard slot fixed.
- `still-desktop/src/canvas.css` — tab strip/track, squish sizing, drag placeholder, ghost, active/hover/close/add, enter/width/transform transitions, Liquid Glass, dark, and narrow-width styles; topbar `height: auto; min-height: 44px` fix; `.liquid-glass .canvas-viewport` glass surface gradient.
- `still-desktop/src/WorkspaceCanvas.tsx` — canvas viewport structure used by the glass surface styling.
- `still-desktop/src/localization.tsx` — `workspaceTabs`, `closeWorkspaceTab`, `workspaceTabCreated`, `workspaceTabClosed`, `workspaceTabReopened`, `noClosedWorkspaceTab` (EN/zh-CN).
- `still-desktop/tests/workspace-tabs.test.mjs` — naming, index reorder with Dashboard preservation, pointer wiring, sidebar sync, shortcut, plus pinned `+`/topbar growth, reveal wiring, glass viewport, and styling tests.
- `still-desktop/tests/workspace-controls.test.mjs` — corrected stale reveal-zone and dock assertions.
- `still-desktop/tests/e2e/workspace-tabs.spec.ts` — browser tests for create, immediate close, reopen, pointer drag reorder with a styled fixed ghost, sidebar order sync, width squish, 19-tab overflow with equal widths, pinned `+` hitbox across adds, active-tab reveal, and non-black glass canvas.

## Checks
- `pnpm exec tsx --test tests/workspace-tabs.test.mjs tests/workspace-controls.test.mjs`: 11/11 passed (includes new pinned-plus, reveal, and glass-surface assertions).
- `pnpm exec playwright test tests/e2e/workspace-tabs.spec.ts`: 2/2 passed (base tab workflow; 19-tab overflow with squish, pinned `+`, reveal, and canvas gradient).
- `pnpm test` (full unit suite): 680/697 passed. The 17 failures are in unrelated suites (apps widget, settings-dialog source-match, widget relaunch/resize/lock, inline tray, quick-save, library preview, dashboard home, tour, fullscreen, workspace dock); the tab and workspace-control suites pass both alone and inside the full run.
- `pnpm check` (`tsc --noEmit`): passed.
- `pnpm build`: passed (Vite production build; existing chunk-size warning only).
- Desktop app relaunched against the running Vite server for manual verification.

## Handoff
- The `deleteWorkspace` modal/state still exists in `App.tsx` but is no longer triggered by tab, sidebar, arrange, or console delete paths.
- Closed-tab history is intentionally in-memory only; it is not persisted across app restarts.
- `Ctrl+T` is intercepted directly in the App keydown handler because `T` is reserved by the configurable shortcut system.
- Reopened workspaces restore their saved widgets, but native app panels that were released on close stay closed until relaunched.
- Tabs stop shrinking at 72 px and the track scrolls horizontally beyond that point; close buttons stay visible at the minimum width.
- Overflow auto-reveal scrolls to the end of the track, matching a new tab being pushed in from the `+`; it does not remember per-tab scroll positions.
- The topbar grows when shortcut controls wrap (e.g. after opening a custom workspace with Save layout). The tab strip moves down with it rather than being overlapped.
- Remaining dark pixels on an empty new tab are UI chrome, not the canvas surface.
