# Task: Packaged application shortcuts

- Agent: Codex (GPT-6)
- Time: 2026-12-01T16:45:57+08:00

## Done
- Include Start Menu and desktop shortcuts with a Windows AppUserModelID even when they have no executable path, and use the existing AppUserModelID window matching for launch and attachment.
- Apply the 500-item limit after unsupported shortcuts are filtered, so early unsupported entries cannot hide valid apps.

## Files
- `still-desktop/src-tauri/src/app_picker.rs`
- `still-desktop/src-tauri/src/app_panel.rs`

## Checks
- Windows native compilation and execution unavailable in this Linux environment.

## Handoff
- This recognizes packaged-app shortcuts on disk; AppsFolder-only entries without a physical shortcut still require Windows Shell namespace enumeration. Verify ChatGPT discovery and attach on Windows.
