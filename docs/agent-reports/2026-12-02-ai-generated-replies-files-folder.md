# Task: Model generated assistant replies and workbench capabilities

- Agent: Codex
- Time: 2026-12-02, Asia/Shanghai
- Base: `32378e9cfa334f26fad9cd37e9fd7e3e352f93bb` from `origin/main`
- Branch: `agent/codex/ai-generated-replies-files-folder`

## Done

- Split application facts from model wording. The assistant generates clarification questions and operation summaries using a response mode that cannot dispatch actions. App validation failures and review controls remain UI feedback. A reply failure cannot repeat the operation.
- Removed fabricated conversation from the TypeScript and Rust reply parsers, and removed prewritten questions from the local clarification checks. The checks send missing fields, candidates, or prerequisite facts to the provider. Added a bounded DeepSeek structured retry for empty, truncated, or incompatible replies, while retaining validation and refusing to retry semantic safety failures.
- Made the global fast execution switch govern saved-command classification. Commands run through the chosen model when the shortcut is off.
- Added typed operations for adding installed desktop apps via the existing Apps attachment path and creating one named directory in the current connected Files folder. The native directory operation takes the relative destination path, matching the manual Files interface on the separate Preview 15 branch.
- Included locked widget state in layout context. Proposed layouts still go through validation and user confirmation.

## Files

- `still-desktop/src/AssistantPanel.tsx` and `still-desktop/src/{domain,platform}/assistant*.ts`
- `still-desktop/src-tauri/src/assistant{,_protocol}.rs`
- `still-desktop/src-tauri/src/files.rs` and the workbench and collection dispatchers
- Assistant, workbench, and collection regression tests

## Checks

- TypeScript check and Git whitespace check passed.
- The assistant, workbench, collection, and Library protocol suites passed 264 of 264 tests, using mocked native IPC where relevant.
- Real `deepseek-flash` requests returned a Favorites clarification, a Firefox installed-app operation from the follow-up, a Files folder operation with the exact parent path, and a layout preserving the locked timer. A real reply-only request generated a receipt without proposing another action. These were API calls with application-derived instructions and temporary data. They did not exercise the packaged Tauri app or Windows native execution.
- The Windows app attach and Files write paths still need interactive acceptance on Windows. [Windows CI](https://github.com/grumpchen/Still/actions/runs/46833698032) started from the first repair commit and does not publish a release.

## Handoff

- Compared the committed Preview 15 work at `9c285e40ecb6159e4005efb97e09c2c1040d6722`. Shared files are `src-tauri/src/assistant_protocol.rs`, `src-tauri/src/files.rs`, `src/App.tsx`, `src/AssistantPanel.tsx`, `src/domain/assistant.ts`, `src/localization.tsx`, `src/platform/assistant.ts`, `src/platform/files.ts`, `tests/assistant-panel.test.mjs`, and `tests/assistant.test.mjs`, all relative to `still-desktop/`. Use one implementation of the common native folder operation when integrating.
