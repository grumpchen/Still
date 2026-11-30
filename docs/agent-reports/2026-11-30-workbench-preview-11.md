# Task: Workbench Preview 11

- Agent: Codex
- Time: 2026-11-30T14:36:42+08:00

## Done
- Refined Still's shared top bar, sidebar, Dashboard, Library, Console and assistant interaction styling using the supplied Apple Design guidance, with Preview 9 as the visual baseline.
- Preserved the Preview 10 volume control. Published Workbench Preview 11 from source commit `f0ca830e3bdfe0b056f9fd4e1ccc4a393e37ef18`.

## Files
- `docs/release-notes/workbench-preview-11.md`
- `.github/workflows/publish-workbench-preview.yml`
- Source UI changes are in `agent/codex/still-navigation-polish` at the source commit above.

## Checks
- Local TypeScript/Vite production build passed.
- Focused Chromium UI checks: 10 passed, covering Console, Dashboard interactions, settings, volume and sidebar behavior.
- GitHub Actions Windows build and artifact hash verification passed. The executable SHA-256 is `75f0ad6b405cd9c7d5de3280d51af98ea5ec30991bb77b1a0247feda1c060ce6`.
- Windows native workbench and tray automation smoke checks passed.
- Full frontend regression workflow step failed. The focused browser checks passed independently. The full suite failure cause was not established in this handoff.
- Physical audio hardware was not available for validation.

## Handoff
- Release `v0.2372-workbench.11` is published and its tag points to the source commit above. Windows verification workflow: `46342547679`; release workflow: `46342676251`.
- No additional release action is pending.
