# formā v0.2372 Workbench Preview 14

This preview includes all accumulated workbench changes since Preview 12:

- Restored the Preview 9 glass appearance, transparent top bar and controls, slim consistent typography, and metal styling for minimized widgets.
- Moved Files search to one box at the top of the view, with Search, clear, Enter, and Escape behavior. Chrome-owned popups are raised above other app panels without stealing focus.
- Added an **All widgets** scope for add-on defaults in Console. Add-ons can be applied across existing and future widgets, while individual widget types can still be configured separately. formā AI can read and change the same settings.
- Improved Mode selection and editing, added per-mode delete buttons, and made the Mode editor and Focus/Clock timer dismiss reliably when another modal opens or the user clicks outside.
- Added workspace deletion from the sidebar and Console, with confirmation and recovery through Undo.
- Removed the obsolete Tag Color Status widget while retaining supported color-tag and task-status add-ons.
- Added the **No overlap** top-bar mode. When enabled, it separates existing cards and prevents future card moves, resizes, restores, and additions from overlapping. Turn it off to allow free stacking again.
- Fixed **All widgets → Lock** so enabling it locks every existing widget across workspaces, including widgets that were individually unlocked. New widgets inherit the selected default, and mixed state is shown when some widgets differ.
- Improved AI full-space layout requests such as “make them take all the space.” formā now prepares a balanced full-canvas layout preview for review before applying it, and explains when locked or minimized widgets prevent the layout.
- Group entries can be reordered by dragging their cards. Stored widget entries use the same compact metallic appearance as minimized widgets.
- Added Previous, Play/Pause, and Next controls to the top-bar Now Playing capsule, with consistently sized album artwork and Liquid Glass controls.
- Workspace switching now shows each workspace's widgets immediately at their saved positions without an entrance animation.
- Console add-on switches show mixed widget states with a split track and an off-position thumb; clicking a mixed add-on switch now enables it across its scope. The new formā mark uses a square, wave-line icon, and Groups keep room for two minimized widgets when collapsed or minimized.

The release workflow validates TypeScript, focused frontend tests, Rust tests, and builds the Windows x64 executable. Two real-window fixture tests are skipped on the hosted runner because it does not provide the expected desktop geometry. Live Windows GUI behavior was not tested.
