# Task: Investigate native app popup lag

- Agent: Codex (GPT-6)
- Time: 2026-12-01 (Asia/Shanghai)

## Done
- Throttled repeated native app size-probe retries while preserving continued retries and immediate normal geometry updates; no popup is dismissed or blocked.
- Added an automated check for bounded retries and stopping when the size settles.

## Files
- `still-desktop/src/AppsWidget.tsx`
- `still-desktop/tests/apps-widget-present.test.mjs`

## Checks
- `pnpm check` passed.
- Focused geometry, rendered presentation and probe retry tests passed (3 tests).
- The Chrome profile-picker test times out both on the unchanged baseline and with this change.
- No Windows native or real Firefox popup verification was available in this Linux environment.

## Handoff
- This mitigates a potential high-frequency retry loop; the popup spilling beyond the widget is not confirmed fixed and requires native Windows investigation.
