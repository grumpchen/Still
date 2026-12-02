# formā v0.2372 Workbench Preview 14

This preview includes all accumulated workbench changes since Preview 12:

- Restored the Preview 9 glass appearance, transparent top bar and controls, slim consistent typography, and metal styling for minimized widgets.
- Moved Files search to one box at the top of the view, with Search, clear, Enter, and Escape behavior. Chrome-owned popups are raised above other app panels without stealing focus.
- Added an **All widgets** scope for add-on defaults in Console. Add-ons can be applied across existing and future widgets, while individual widget types can still be configured separately. formā AI can read and change the same settings.
- Improved Mode selection and editing, added per-mode delete buttons, and made the Mode editor and Focus/Clock timer dismiss reliably when another modal opens or the user clicks outside.
- Added workspace deletion from the sidebar and Console, with confirmation and recovery through Undo.
- Removed the obsolete Tag Color Status widget while retaining supported color-tag and task-status add-ons.
- Added the **No overlap** top-bar mode. When enabled, it separates existing cards and prevents future card moves, resizes, restores, and additions from overlapping. Turn it off to allow free stacking again.
- **All widgets → Lock** now only adds or removes the Lock add-on across widgets and sets the default for new widgets. It preserves each widget's own locked or unlocked state.
- Improved AI full-space layout requests such as “make them take all the space.” formā now prepares a balanced full-canvas layout preview for review before applying it, and explains when locked or minimized widgets prevent the layout.
- Group entries can be reordered by dragging their cards. Stored widget entries use the same compact metallic appearance as minimized widgets.
- Added Previous, Play/Pause, and Next controls to the top-bar Now Playing capsule, with consistently sized album artwork and Liquid Glass controls.
- Workspace switching now shows each workspace's widgets immediately at their saved positions without an entrance animation.
- Console add-on switches show mixed widget states with a centered minus indicator; clicking a mixed add-on switch now enables it across its scope. The new formā mark uses a square, wave-line icon, and Groups use a rounded header and preserve the default width when collapsed.

- Added an AI add-on that opens the assistant focused on the selected widget.
- Add widget types to Favorites using the star in each widget header; open them from the Shortcuts dock or the canvas context menu. Existing saved shortcuts remain available.
- formā AI can remove all widget add-ons across widget types and workspaces while preserving lock state.

- Appearance now offers dark and light static wallpapers or a transparent background, with Solid or Transparent widget material. The light wallpaper uses a soft gray abstract design.

- Moved system volume closer to the center of the top bar and slimmed its slider track.

- Favorites now shows saved widget types and apps above a catalog for adding and removing widget types. Installed apps and app widgets have a favorite control. Earlier saved items remain stored.
- The assistant opens below the top bar, and its widget add-on button reads AI. The assistant can add or remove a widget type or a selected saved app from Favorites.
- The revealed sidebar and assistant reserve their screen area over attached native app windows.
- Settings includes an AI fast-execution switch, off by default. When enabled, formā checks direct requests for simplicity before deciding whether to execute them immediately.

The release workflow validates TypeScript, focused frontend tests, Rust tests, and builds the Windows x64 executable. Two real-window fixture tests are skipped on the hosted runner because it does not provide the expected desktop geometry. Live Windows GUI behavior was not tested.


## Latest update

- Link two widgets on any side from the widget add-on menu. Linked widgets move, resize, minimize and restore together; links persist across restart. Unlink them before transferring workspaces or using snap/stack layouts.
- Native application windows temporarily hide while the Console is open, or while the expanded sidebar overlaps them, and return when clear.
- The Settings Plugins tab is temporarily hidden; installed add-ons and their settings are retained.
- Favorites has an edit mode for choosing favorite widget types; the full catalog remains available to click or drag onto the workspace. Context menus are shown above attached native app windows.
- Group links appear below widgets and open in the Windows default browser. Add a widget opens a centered Apps and Favorites picker, including installed apps and saved favorites.
- Chrome and Firefox can open another window when a matching app is already in formā. Other applications retain the existing already-open warning.
- The installed-app scan includes packaged application shortcuts that expose a Windows app identifier. Store applications without a physical shortcut are not yet discoverable through AppsFolder enumeration.
- Restoring an Apps widget collected in a Group now reconnects a unique matching app window if its collection marker was lost; when multiple windows match, formā asks you to attach the intended one.
- Collapsed Groups now use the width of two minimized widgets and no longer gain extra width from the layered outline.
- Added the Tauri permission that lets Group links open in the Windows default browser.
- Browser widgets now start at a larger size to reduce startup lag. Invalid or stale app-panel bounds are recovered without leaving a persistent error banner.
- Favorite edit mode highlights selected widget types, and app favorites can be removed with a dedicated × control without opening the app. AI handles a direct “remove all favorites” request, and fast execution can be switched on or off in Settings (off by default).
- AI can create or remove links between two named or selected widgets, including Apps widgets with attached native windows. Linked state is visible to workspace inspection; attached windows follow the widget panel. AI can move an attached Apps widget between regular workspaces.
- Console global plugin switches are available to AI alongside per-widget-type add-on controls. Disabling a global plugin preserves individual widget settings, including each widget's lock state.
- When workspace screenshots are shared, visual models can inspect visible native app content. Native app content actions such as clicking controls or typing into the app are not yet wired to AI.

Native window behavior and packaged-app discovery require a Windows user verification.

Windows x64 SHA-256: `ac542285574b70e6ef75504b6d076a52feece15f8ecd10b25e32574ce21ff27d`
