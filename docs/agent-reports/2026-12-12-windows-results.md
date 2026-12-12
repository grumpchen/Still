# Task: Preview 17 Windows test diagnosis

- Agent: Codex
- Time: 2026-12-12T00:44:27+00:00

## Done
- Isolated a read-only summary job for Windows run 48906802087 on the exact release commit. Local access to the redirected GitHub log blob failed. The summary extracts counts, failed test names, and Rust panic locations.
- No application code changes.

## Files
- .github/workflows/preview17-results.yml

## Checks
- Parsed the workflow YAML and compiled its Python. Checked the parser with local Node output and a synthetic Rust failure.
- The independent Linux comparison using preinstalled dependencies recorded 629 passed and 77 failed out of 706. Two failures are parent tests.

## Handoff
- Use check annotations for Windows results. This workflow reads only the fixed run and is scoped to a temporary branch. Do not merge it into main.
