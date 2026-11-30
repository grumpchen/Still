# Update Workbench Preview 14

Updated the existing `v0.2372-workbench.14` release instead of publishing a new version. The Windows release workflow now supports a manual update of an existing tag, builds from the selected branch, overwrites the matching executable asset, and refreshes the release notes and SHA-256 checksum.

The update includes the accumulated Preview 12–14 UI, Console, workspace, search, no-overlap, All widgets Lock, and AI full-space layout changes. Windows CI validates TypeScript, focused frontend tests, Rust tests, and the Windows executable build. Live Windows GUI behavior is not verified here.
