Windows x64 test build.

- The top bar groups workspace and mode tools separately from AI, Console, and audio. Common actions remain reachable in narrow windows.
- The sidebar uses a more readable inset surface in light and dark Liquid Glass, with a clearer active workspace. Edge reveal hands off to the sidebar as you move into it, and the manual toggle stays outside the open sidebar.
- Dashboard, Library, Console, and AI controls have more consistent press and keyboard focus feedback. The navigation surfaces respect reduced transparency and increased contrast preferences.
- This build retains Preview 10's volume slider and widget type controls with Preview 9's shared visual style. Console and Dashboard dragging have smoother pointer tracking and drop behavior.

The Windows build and native workbench and tray automation smoke tests passed. The full frontend regression step did not pass. Physical audio hardware was not tested.

Source: `f0ca830e3bdfe0b056f9fd4e1ccc4a393e37ef18`

Windows CI: https://github.com/grumpchen/Still/actions/runs/46342547679
