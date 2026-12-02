# Preview 16 integration and release report

## Integration

- Base: current `origin/main` `32378e9cfa334f26fad9cd37e9fd7e3e352f93bb`.
- Integrated AI handoff commit `7f09a82d4d13844e124f0adb17742d41a57fd671` and the Preview 15 work, including Favorites edit controls and PDF number targets.
- Integration commit: `16a6ce4d02680cf609888b7b6f9fac24e81902db` on `agent/codex/integrate-preview16`.
- Created independent pre-release tag `v0.2372-workbench.16`. `main` was not changed; Preview 15 tag remains `766605cc072ac8d364810abb7a61ffd62a7b3a71`.
- Manual Files folder creation and AI Files folder creation both use the native `ManagedFileAction::CreateFolder` operation.

## Checks

- `pnpm check`: passed.
- Local integration-focused tests covering assistant panel, Favorites, Groups, system volume, Files browse and workbench operations: 55/55 passed.
- GitHub Windows prerelease run `46865162187`: success. TypeScript check, focused test suite, Rust tests and Windows executable build all passed.
- Full Linux frontend suite was attempted. It retains the known DOM/source assertion failures and native window fixture timeout documented in `2026-12-02-ai-review-main-32378.md`; Windows release focused suite passed.
- No live DeepSeek/API model tests were run, per request. No live model output or native Windows interactive behavior is claimed as verified.

## Release asset and download verification

- Release: https://github.com/grumpchen/Still/releases/tag/v0.2372-workbench.16
- Asset: `ver0.2372-workbench.16.exe` (25,064,448 bytes).
- SHA-256: `83c67797cd933221f7314a0d96a2ad686518bc8cc0373e4b6ab4b809f3726430`.
- Raw URL: https://github.com/grumpchen/Still/releases/download/v0.2372-workbench.16/ver0.2372-workbench.16.exe
- Proxy URL: https://ghfast.top/https://github.com/grumpchen/Still/releases/download/v0.2372-workbench.16/ver0.2372-workbench.16.exe
- Downloaded both URLs. SHA-256 matched for both and `cmp` confirmed byte-for-byte equality.

## Suggested Windows acceptance

1. Install Preview 16 and verify Preview 15 is still installed/available.
2. Try a simple AI Command (for example, add four Notes widgets) with fast execution enabled, then try a complex action and verify it requests review.
3. Ask for an unnamed Favorites change; verify AI asks which widget type. Answer “all” only if intending to clear Favorites, and confirm add-on states remain unchanged.
4. Ask to add two Firefox instances and verify clarification/creation does not duplicate either one.
5. Lock a widget, request a layout, and verify the locked widget stays fixed.
6. Connect a temporary Files root; create separate folders manually and through AI, then try a duplicate or traversal name and verify it is rejected.
7. Check system volume follow-up and PDF number detection/calculation.

Color Tag behavior is not part of this release acceptance; user reports it is currently not working and asked to leave it aside.
