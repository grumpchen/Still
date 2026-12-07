# Task: Tauri updater

- Agent: Codex
- Time: 2026-12-07T09:11:26+08:00

## Done
- Added the Tauri updater plugin and public verification key to the desktop app.
- Added a dismissible in-app update notice that checks once shortly after startup and offers Install update or Later.
- Configured signed NSIS updater artifacts and a prerelease-safe update feed branch.
- Updated the prerelease workflow to normalize legacy workbench tags to SemVer updater versions while keeping the existing EXE release asset.
- The private signing key remains outside the repository; GitHub Actions needs the `TAURI_SIGNING_PRIVATE_KEY` secret before signed release builds can run.

## Files
- `still-desktop/src/UpdaterNotice.tsx`
- `still-desktop/src/main.tsx`
- `still-desktop/package.json` and `still-desktop/pnpm-lock.yaml`
- `still-desktop/src-tauri/Cargo.toml` and `still-desktop/src-tauri/Cargo.lock`
- `still-desktop/src-tauri/tauri.conf.json`
- `still-desktop/src-tauri/capabilities/main.json`
- `still-desktop/src-tauri/src/main.rs`
- `.github/workflows/windows-build.yml`
- `.github/workflows/windows-release.yml`
- `still-desktop/README.md` and `still-desktop/docs/updater.md`

## Checks
- Hosted TypeScript check passed.
- Hosted Rust regression tests passed (152 tests); both native geometry fixture checks passed.
- Hosted Windows executable build passed with the updater plugin.
- Existing frontend regression suite failed across unrelated Dashboard, sidebar, shortcut, Apps, and storage expectations.
- Existing native UI smoke checks failed at console and AI/sidebar interactions.
- Signed release workflow was not run because the GitHub Actions signing-key secret has not been added.
- The running local preview was not used to visually verify this branch.

## Handoff
- Existing portable EXE installs need one manual install of the first updater-enabled NSIS installer.
- Add the private key from the separately saved local key file to repository Actions secrets as `TAURI_SIGNING_PRIVATE_KEY` before publishing the first signed prerelease.
- Do not merge into `main` or publish a release until the feature branch checks pass and the user reviews the result.
