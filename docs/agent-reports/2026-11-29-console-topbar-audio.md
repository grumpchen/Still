# Task: Design Console and add top bar controls

- Agent: Codex
- Time: 2026-11-29 Asia/Shanghai

## Done

- Console opens from the top bar. Widgets is the starting tab and uses a master list and an inspector. Selecting a widget shows its settings. Locate is a separate action.
- Widget behavior includes position lock, keep in front and reopen policy. The inspector shows add-ons applicable to the selected widget. Plugins exposes global availability switches and a collection view for Color Tags. Task Status is off by default. Global switches retain settings and data.
- Workspaces provides workspace navigation and saved layout access. AI provides access to the shared chat and current activity.
- Added the Windows default audio output volume slider and one-click mute control. Reads refresh periodically and writes are serialized.
- Added contextual countdown, upcoming linked class and save status. The header opens the timer or associated workspace when requested.
- Corrected inherited TypeScript errors in sidebar settings restoration and the outside click listener.

## Files

- TopbarActivity.tsx, SystemVolume.tsx and their styles
- Native system_volume command and main webview authorization
- automation-rules.test.mjs

## Checks

- 22 automation tests passed, including one execution per due 15-second interval and simulated native tray ticks.
- The reported bounded chat request parses into four scheduled intervals.
- Five focused Chromium flows passed: repeated chat with stop, click/open trigger with chat closed, capture filing once, scheduled layout application without workspace switching, and Run due now through Settings.
- TypeScript passed on the audio branch before final integration. Windows Actions run 46278341686 built the audio branch's first candidate. Run 46278747972 includes the dedicated native tray smoke and audio ACL.
- The current Windows workflow still reports failures in the broader frontend regression suite.

## Handoff

- Luna owns Console core on agent/luna/console. Codex owns native audio, contextual top bar and integration.
- Validate the combined branch before publishing anything. No release is part of this task.
