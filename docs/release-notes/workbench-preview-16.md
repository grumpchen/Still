# formā v0.2372 Workbench Preview 16

This independent pre-release preserves Preview 15 and adds the following updates:

- All natural-language chat and AI Command requests go through the selected AI model before any workspace action can run. The optional fast-execution setting and local chat shortcuts were removed; model-returned actions still pass validation before execution.
- Widget bars now expose color-tag selection directly, including clearing a tag; the color palette opens outside the widget card.
- AI generates its own clarification questions and operation summaries from current conversation context and confirmed application results. It no longer relies on fixed dialogue templates. A reply-generation failure does not repeat an operation.
- AI can add installed desktop apps, create a folder inside the current connected Files directory, move a named widget into a Group, and restore collected widgets. Manual and AI folder creation share the same native Files operation and safe path checks.
- Favorites follow-ups remain scoped to Favorites. Firefox multi-add requests and named layout changes receive stricter target checks; locked widgets are included in layout context and cannot be moved by a layout proposal.
- Apps favorites are edited explicitly: the app catalog has no permanent star badges; use **Edit favorites** to add or remove apps.
- Preview 15 updates remain, including system-volume control and follow-ups, the PDF calculation picker and number highlighting, and Files folder creation.

## Acceptance steps

1. Install Preview 16 and confirm Preview 15 remains available.
2. In a temporary workspace, ask AI to add two Firefox widgets. Check the model's clarification if it needs app identity, then verify each confirmed app widget appears once.
3. Lock one widget and ask AI to arrange the workspace. Confirm it is identified as locked and the proposal leaves it unchanged.
4. Connect a temporary Files folder. Create a subfolder manually, then ask AI to create a different subfolder. Confirm both use the selected root and collisions or traversal paths are rejected.
5. Ask AI to change Favorites without naming a type and verify the model asks a useful follow-up. Answer “all” and confirm only Favorites are cleared.
6. Check an operation with a successful result and one with a missing prerequisite. Confirm the generated reply reflects the actual result and that a reply error does not repeat the operation.
7. Check system-volume follow-up, PDF number selection and arithmetic, and the Apps catalog's Edit favorites controls.

Windows x64 SHA-256: added by the Windows release workflow.
