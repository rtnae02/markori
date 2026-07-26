---
name: ship
description: Validate, review, stage, commit, package, push, or prepare a completed Iruda browser-extension work unit. Use only when the user explicitly asks to ship, commit, package for the web store, push, or open a pull request; never invoke it merely because implementation finished.
---

# Ship

Prepare one intentional extension delivery without absorbing unrelated worktree changes or publishing externally without permission.

## Workflow

1. Read `git status --short --branch` and inspect the complete diff. Treat pre-existing changes as user-owned.
2. Confirm the delivery scope and separate unrelated hunks before staging.
3. Run focused checks during review, then run `npm run verify` for the final work unit.
4. Review manifest version and permissions, generated assets/locales/licenses, QA coverage, and stale `AGENTS.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`, or glossary references.
5. Stage only the current work unit. Inspect the cached diff before committing.
6. Create one focused commit only when the user requested a commit.
7. Run `npm run release:web-store` only when the user explicitly requests a Web Store package and approves any required network audit. Inspect the produced archive; do not upload it.
8. Push or open a pull request only when explicitly requested.

## Guardrails

- Do not change the version, tag a release, publish to the Chrome Web Store, or modify credentials implicitly.
- Do not use destructive Git cleanup to isolate the work.
- Report checks not run, packaging warnings, audit failures, and remaining work.
