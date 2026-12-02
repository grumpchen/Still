# Task: Model generated assistant replies and workbench capabilities

- Agent: Codex
- Time: 2026-12-02T15:33:51+08:00
- Base: `32378e9cfa334f26fad9cd37e9fd7e3e352f93bb` from `origin/main`
- Branch: `agent/codex/ai-generated-replies-files-folder`

## Done

- Split application facts from model wording. The assistant generates clarification questions and operation summaries using a response mode that cannot dispatch actions. App validation failures and review controls remain UI feedback. A reply failure cannot repeat the operation.
- Removed fabricated conversation from the TypeScript and Rust reply parsers, and removed prewritten questions from the local clarification checks. The checks send missing fields, candidates, or prerequisite facts to the provider. Added a bounded DeepSeek structured retry for empty, truncated, or incompatible replies, while retaining validation and refusing to retry semantic safety failures.
- Made the global fast execution switch govern saved-command classification. Commands run through the chosen model when the shortcut is off.
- Added typed operations for adding installed desktop apps via the existing Apps attachment path and creating one named directory in the current connected Files folder. The native directory operation takes the relative destination path, matching the manual Files interface on the separate Preview 15 branch.
- Included locked widget state and explicitly named canvas sides in layout context. Layout validation rejects unrequested size changes and swapped sides. Applying a preview requires user confirmation.

## Files

- `still-desktop/src/AssistantPanel.tsx` and `still-desktop/src/{domain,platform}/assistant*.ts`
- `still-desktop/src-tauri/src/assistant{,_protocol}.rs`
- `still-desktop/src-tauri/src/files.rs` and the workbench and collection dispatchers
- Assistant, workbench, and collection regression tests

## Checks

- TypeScript check and Git whitespace check passed.
- The assistant, workbench, collection, and Library protocol suites passed 265 of 265 tests, using mocked native IPC where relevant.
- The full frontend suite before the last layout validation test passed 651 of 670. The 19 remaining failures all occur on the clean baseline. The baseline memory receipt test now passes after its expected wording was updated.
- A standalone Rust harness compiled the repository protocol and ran 28 tests, including real directory creation in a Linux temporary root. The test covers collision, traversal, and missing parents.
- Real `deepseek-flash` responses passed the compiled formā Rust request and response protocol for a Favorites clarification, Firefox attachment intent, Files folder creation intent, read-only operation wording, the named layout, and feedback about repetition. The feedback case required the conversational recovery path. The API tests used an isolated HTTP transport and did not run the packaged Tauri UI.
- The Windows app attach and Files write paths still need interactive acceptance on Windows. Earlier Windows CI runs use prior repair commits and do not publish a release. The standalone Rust suite covers the updated protocol assertion that had failed on the preceding Windows run.

## Handoff

- Compared the committed Preview 15 work at `9c285e40ecb6159e4005efb97e09c2c1040d6722`. Shared files are `src-tauri/src/assistant_protocol.rs`, `src-tauri/src/files.rs`, `src/App.tsx`, `src/AssistantPanel.tsx`, `src/domain/assistant.ts`, `src/localization.tsx`, `src/platform/assistant.ts`, `src/platform/files.ts`, `tests/assistant-panel.test.mjs`, and `tests/assistant.test.mjs`, all relative to `still-desktop/`. Use one implementation of the common native folder operation when integrating.
