---
name: still-ui
description: Design, implement, or review Still desktop UI using familiar app workflows. Use for Files, Notes, tabs, PDF, Dashboard, Library, Settings, and Still AI interaction changes.
---

# Still UI

Use a familiar desktop app as a reference for the task the user wants to complete. If the user names an app or shares a screenshot, use that reference first. Borrow interaction conventions and keep Still's own visual design, spacing, and glass surfaces.

| Still feature | Default reference | Patterns to consider |
| --- | --- | --- |
| Files and Library | Windows File Explorer | Breadcrumbs, Back and Up, a single search field with clear and explicit scope, contextual file actions, and predictable list selection. |
| Notes Home | Microsoft Word Home | Make saved notes easy to find. Clicking a note opens it in the current Notes editor. Keep new and open actions near the list. |
| Notes editing | Microsoft Word and Apple Notes | Apply formatting to the selection, keep the writing area readable, and make save state clear. |
| Tabs | Chrome or Edge | Drag left or right to reorder, show the drop position, and keep the active tab selected. |
| PDF | Edge PDF viewer | Keep page navigation, zoom, search, and selection close to the document. Preserve reading position when opening a menu. |
| Settings | Windows Settings | Group related preferences and put advanced controls where users would look for them. |
| Still AI | Familiar chat assistants | Keep one conversation across workspaces. Show the active target when useful and report actual operation results. |

## Before editing

1. Identify the feature's normal entry point, the primary action, and how the user returns or cancels.
2. Pick the closest reference and identify the specific behavior to reuse. Consider widget size and the user's latest instructions.
3. Check Still's existing components, styles, localization, and keyboard behavior. Reuse a matching control when one exists.

## While editing and reviewing

- Keep frequent actions visible. Group secondary actions into a clearly named menu. Right-click menus act on the item clicked.
- Keep focus, scroll, selection, and unsaved edits stable during ordinary actions. Avoid jumping to another widget or workspace unless that is the requested destination.
- Check the flow using the controls users actually see, including completion, cancellation, and empty or error states. For narrow widgets, check that controls fit and stay reachable.
- Compare light and Liquid Glass appearances when changing shared styles. Keep visual verification separate from claims about builds or static checks.
