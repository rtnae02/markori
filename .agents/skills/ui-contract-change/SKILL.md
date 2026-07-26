---
name: ui-contract-change
description: Update and verify shared Iruda browser-extension UI contracts used by the side panel and options page. Use for shared design tokens, themes, typography, layout metrics, reusable UI primitives, sidebar or main-panel chrome, accessibility states, and cross-surface visual rules; do not use for feature-local copy or one-off styling.
---

# UI Contract Change

Keep shared side-panel and options-page presentation policy aligned with `DESIGN.md` and its runtime sources.

## Workflow

1. Confirm the change affects a shared contract rather than one feature-local style.
2. Read `AGENTS.md`, `DESIGN.md`, `docs/ARCHITECTURE.md`, and the nearest retained subtree instructions.
3. Locate the owner:
   - theme contract: `src/theme`
   - global utilities and font policy: `src/index.css`
   - shared primitives: `src/components/ui`
   - shared shell: sidebar, overlay scroll area, and main panel modules
4. Change the narrowest owner and keep component callers dependent on semantic roles rather than duplicated raw values.
5. Update `DESIGN.md` when the public token, theme, metric, primitive, or shared shell contract changes.
6. Add or update a focused QA contract at the public interface. Do not create a generic primitive without a real shared consumer.
7. Inspect the side panel and options page when both consume the changed contract.

## Visual checks

- light and dark themes
- side-panel constrained width and options-page wider layout
- hover, focus-visible, selected, disabled, empty, and overflow states affected by the change
- Korean and English labels when text width or typography changes

## Verification

- Focused UI/QA tests
- `npm run typecheck`
- `npm run build`
- `npm run verify` for a shared cross-surface contract
