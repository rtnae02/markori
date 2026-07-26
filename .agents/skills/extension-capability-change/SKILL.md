---
name: extension-capability-change
description: Implement and verify Iruda Manifest V3 browser-extension capabilities across the manifest, service worker, Chrome API adapter, side panel, and options page. Use for permissions, storage, messaging, sidePanel behavior, background lifecycle, extension assets, or any UI request that requires Chrome extension APIs.
---

# Extension Capability Change

Expose Chrome capabilities through a small typed adapter while keeping permissions minimal and service-worker lifecycle behavior out of React UI.

## Workflow

1. Read `AGENTS.md`, `docs/ARCHITECTURE.md`, `UBIQUITOUS_LANGUAGE.md`, the relevant manifest files, and the nearest retained subtree instructions.
2. Define the user goal, required Chrome capability, permission impact, unavailable-API fallback, and focused verification.
3. Identify the source of truth before editing duplicated build inputs such as root/public manifests, locales, icons, or generated license data.
4. Add or update the smallest typed capability in `src/lib/extension.ts` or a focused adapter beside it.
5. Keep install/startup and background lifecycle orchestration in `src/background.ts`. Keep side-panel and options state in their React owners.
6. Let UI components call the adapter instead of reading the global `chrome` object directly.
7. Add a manifest permission only when the capability cannot work without it. Document the reason and avoid broad host permissions.
8. Preserve graceful behavior when an API is missing, rejected, or unavailable outside the packaged extension.
9. Update focused QA contracts for the manifest, adapter, service worker, and affected surface.

## Safety rules

- Do not expose raw Chrome objects as a general application interface.
- Do not assume the service worker remains alive between events.
- Do not store secrets in extension local storage or committed configuration.
- Do not add content scripts, host permissions, externally connectable messaging, remote code, or new network access without explicit user scope.
- Do not manually edit generated output when a repository script owns it.

## Verification

- Focused `node --test` QA files for the changed capability
- `npm run typecheck`
- `npm run build`
- `npm run test:extension`
- `npm run verify` when the capability affects packaging, permissions, or more than one runtime surface
