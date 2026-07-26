---
name: improve-codebase-architecture
description: Review and improve the Iruda Manifest V3 browser extension architecture using its glossary, architecture contract, runtime entry points, and QA seams. Use for codebase reviews, dependency and ownership problems, duplicated logic, shallow modules, permission or messaging design, testability, and refactoring plans.
---

# Improve Codebase Architecture

Find refactors that increase locality and hide extension-runtime complexity behind small, stable interfaces.

## Required context

Read `AGENTS.md`, `UBIQUITOUS_LANGUAGE.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`, and the nearest retained subtree instructions before evaluating code. Treat empty documents as undecided contracts, not permission to invent rules.

Inspect actual imports, calls, build outputs, and tests rather than inferring architecture from folder names.

## Runtime seams

Keep these responsibilities explicit:

- Manifest and permissions: packaged capabilities and least-privilege review
- Service worker: `src/background.ts` and lifecycle-safe Chrome behavior
- Side panel: the primary React product surface
- Options page: extension preferences and configuration UI
- Chrome adapter: `src/lib/extension.ts` and typed access to browser capabilities
- Theme and shared UI: reusable presentation policy without Chrome lifecycle ownership
- Build and release: scripts, locale/assets generation, package output, and QA contracts

Do not move service-worker or Chrome API lifecycle behavior into React components. Do not add an abstraction for a single caller unless it meaningfully hides platform complexity or creates a real test seam.

## Review process

1. Map entry points, dependency direction, state owners, Chrome capability access, and verification coverage.
2. Locate duplicated policies, pass-through modules, implicit runtime coupling, permission creep, unsafe lifecycle assumptions, and code that requires many files to understand one change.
3. Apply the deletion test: if deleting a module only redistributes the same complexity across callers, deepen it; if complexity disappears, remove or inline it.
4. Present numbered candidates before changing code. For each include:
   - files and current owner
   - concrete problem and evidence
   - proposed seam or deletion
   - locality, leverage, permission, and test benefits
   - migration risk and focused verification
5. Implement only when the user requests the change. Preserve unrelated dirty work.
6. Update `docs/ARCHITECTURE.md` or an ADR only when an accepted decision changes a durable owner or dependency rule.

## Verification

- Focused tests for the changed interface
- `npm run typecheck`
- `npm run build` for entry-point, manifest, asset, or packaging changes
- `npm run test:extension` for extension runtime changes
- `npm run verify` for the full gate
