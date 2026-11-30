# Task: Top bar Now Playing

- Agent: Codex
- Time: 2026-11-30T20:57:38+08:00

## Done
- Added a Now Playing capsule in the Still top bar with current track and artist, album artwork when available, and Previous, Play/Pause, and Next controls.
- Read the active Windows media session through Global System Media Transport Controls. Each button is disabled when the active session does not support that action.
- Added a non-Windows fallback that returns no media session.
- Replaced Group entry up/down arrow controls with drag-to-reorder for shortcuts and widgets separately. Kept the established metal styling intact.

## Files
- `still-desktop/src/NowPlayingPill.tsx`
- `still-desktop/src/GroupEditor.tsx`
- `still-desktop/src/platform/systemMedia.ts`
- `still-desktop/src-tauri/src/media_controls.rs`
- `still-desktop/src/App.tsx`
- `still-desktop/src/canvas.css`
- `still-desktop/src/Icon.tsx`
- `still-desktop/src-tauri/Cargo.toml`
- `still-desktop/src-tauri/Cargo.lock`
- `still-desktop/src-tauri/src/main.rs`

## Checks
- `pnpm build` passed.
- Rust and native Windows builds were not run because Cargo is not installed in this environment.
- Live media-session and visual behavior were not checked.

## Handoff
- Media metadata and skip support depend on the active player publishing a Windows media session. No release was created.
