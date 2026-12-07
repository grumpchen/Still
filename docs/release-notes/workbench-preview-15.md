# formā v0.2372 Workbench Preview 15

This independent preview keeps Preview 14 available and adds the following assistant fixes:
- Volume follow-ups such as “50” go straight to the Windows volume control when the last assistant message asks for system volume. The assistant displays the new level after Windows confirms it.

- The assistant can move a named widget into a named Group and restore a collected widget from that Group. It uses the same collection and recovery handlers as the canvas, preserves linked pairs, and asks when a widget, Group, or workspace is ambiguous.
- Clearing Favorites only removes favorite widget types and app favorites. A reply of “all” to a Favorites clarification remains scoped to Favorites and leaves add-ons and ordinary saved widget shortcuts unchanged.
- System volume requests ask for a percentage when the level is missing and use formā's existing Windows volume command for explicit levels.
- AI Command fast execution respects both the global Settings switch and the widget switch. With fast execution enabled, the model judges a first run before a simple command can use the fast path; complex commands stay in the normal review flow.

## Windows acceptance

1. Install Preview 15 alongside or separately from Preview 14, then confirm Preview 14 remains available.
2. In a temporary workspace, ask formā to move a uniquely named widget into a named Group, then restore it. Confirm the same widget state returns.
3. Repeat with two same-named widgets and confirm formā asks which one. With linked widgets, confirm they are collected and restored together.
4. Add sample widget types and an app to Favorites, enable an add-on, then ask “remove all items in my Favorites.” Confirm only Favorites membership changes. If formā asks a follow-up, answer “all” and verify add-on state remains unchanged.
5. Check system volume with “adjust the volume,” then set a level. Verify the OS volume changes.
6. Run a simple and a complex AI Command with global fast execution enabled, then disable the global switch and run again. Confirm the simple command is model-judged first, the complex command stays in the standard flow, and global-off does not use the fast route.

Windows x64 SHA-256: added by the Windows release workflow.
