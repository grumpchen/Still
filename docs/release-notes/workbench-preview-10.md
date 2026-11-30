Windows x64 test build.

- **Console → Widgets → By type** applies Clock, Lock, Pin to Front, and Notes sticky mode to widgets of the selected type. New widgets inherit the settings. Dashboard Notes can open the Clock timer from their header.
- **Console → AI** lets you edit instructions for each mode, manage the shared model and memory, and stop active automation.
- Console plugin switches now have aligned tracks and thumbs. Shared controls and Liquid Glass colors have been refined, and the top-bar volume slider has a filled track, keyboard adjustment, and one-click mute.

TypeScript, focused browser tests, the Windows build, and native workbench and tray smoke tests passed. The full frontend regression step did not pass. Physical audio output remains unverified.

Source commit: `c3b1a30ac0bfe1e46edccb1ab37e68c5105c4d81`

Windows CI: https://github.com/grumpchen/Still/actions/runs/46338529193
