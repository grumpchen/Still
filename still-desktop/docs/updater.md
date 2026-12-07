# Desktop updates

The Windows desktop app checks its configured Tauri update feed once shortly after startup. If it finds a newer signed version, an in-app notice offers **Install update** or **Later**. The updater verifies the downloaded bundle before launching the installer.

## One-time signing setup

1. In the GitHub repository, open **Settings → Secrets and variables → Actions**.
2. Add a repository secret named `TAURI_SIGNING_PRIVATE_KEY` containing the private key generated for this app.
3. Keep a secure backup of that key. Never commit it or put it in a workflow file. This key is not password-protected, so no password secret is needed.

The public key is embedded in `src-tauri/tauri.conf.json`. It is safe to publish; the private key is only consumed by the prerelease build workflow.

## Prerelease publishing

The Windows prerelease workflow preserves the existing portable EXE and also creates an NSIS installer, its Tauri `.exe.sig` signature, and a `latest.json` manifest. The updater downloads the same installer offered for manual installation. When publishing is enabled, the workflow publishes the manifest to the `updater-feed` branch, which allows the app to see prereleases without relying on GitHub's stable-only latest release URL.

Legacy preview tags such as `v0.2372-workbench.15` are mapped to SemVer updater versions such as `0.237.3-preview.15`. The normalized version is written to the Tauri config at build time so the updater can compare versions in order.

## End-to-end test

1. Add the Actions secret above.
2. Run the Windows prerelease workflow manually with **Publish the release and update feed** unchecked to produce the `signed-windows-preview` artifact. The manifest in this artifact uses the URL that would be populated when publishing.
3. Once ready to publish, run the workflow with publishing enabled for the next preview tag and its matching release notes. Avoid reusing an existing public release unless intentionally replacing its assets.
4. Install the generated `still-installer-<version>.exe` on a Windows test machine.
5. Publish the next higher preview version using the same workflow.
6. Reopen the installed app. The update notice should appear. Choose **Install update** and confirm the app exits, installs, and comes back on the newer version.
7. Verify the installed app reports the new version and no update notice appears on the next launch.
8. As a negative check on a test feed, alter a copy of the installer without regenerating its signature. The app must refuse to install it.

Install the first updater-enabled NSIS package manually for users who currently run the portable EXE. After that first install, subsequent releases can be installed from the in-app notice.

For local updater configuration and artifact details, see the [Tauri updater documentation](https://v2.tauri.app/plugin/updater/).
