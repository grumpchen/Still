# Task: Library Daily, sidebar toggle, and Notes glass styling

- Agent: Luna implementation agent
- Time: 2026-11-29T18:21:21+08:00 (Asia/Shanghai)

## Done
- Embedded the protected Dashboard page as a built-in Daily view inside Library. Startup opens Library while retaining the protected Dashboard workspace and its stored modules/data; legacy Dashboard navigation routes to Library Daily.
- Removed the separate Dashboard entry from workspace navigation and workspace-number shortcuts.
- Moved the sidebar toggle clear of the overlay while the sidebar is revealed, with a transition and pointer handling so it remains clickable.
- Updated Notes dark-glass top labels to white and made the AI, H2, List, Task, Bold, font, size, and note-link controls share a light rounded control style. Notes Home behavior and editor text were left alone.

## Files
- `still-desktop/src/App.tsx`
- `still-desktop/src/DashboardHome.tsx`
- `still-desktop/src/LibraryHome.tsx`
- `still-desktop/src/canvas.css`
- `still-desktop/src/styles.css`

## Checks
- `git diff --check` — passed.
- Focused source review of Dashboard/Library navigation, startup resume ID preservation, overlay toggle styles, and Notes dark-glass selectors — completed.
- Automated tests were not run per coordinator instruction.

## Handoff
- Existing `tests/dashboard-home-layout.test.mjs` contains an assertion for the former standalone Dashboard render branch; it may need its expectation updated before that suite is run against this change.
- No release created.
