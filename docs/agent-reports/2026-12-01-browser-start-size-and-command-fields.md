# Task: Browser start size and AI Command fields

- Agent: Codex
- Time: 2026-12-01T20:36:34+08:00

## Done
- New Chrome/Firefox and other recognized browser app widgets start at 620×400 logical pixels instead of 360×280. Other app types retain their normal size; selecting a browser for an existing Apps widget preserves any larger size.
- AI Command fields use a white surface and dark text over the light Liquid Glass background; dark appearance retains dark fields and light text.

## Files
- `still-desktop/src/domain/appPicker.ts`
- `still-desktop/src/App.tsx`
- `still-desktop/src/styles.css`
- `still-desktop/tests/app-picker.test.mjs`
- `still-desktop/tests/e2e/workspace-parity.spec.ts`

## Checks
- `pnpm check`: passed.
- Focused App picker, app panel, and AI Command tests: 26 passed.
- `git diff --check`: passed.
- Playwright visual test could not launch because Microsoft Edge is not installed in the environment. Actual browser startup latency was not measured.

## Handoff
- Changes are local and committed with this task; no release was requested.
