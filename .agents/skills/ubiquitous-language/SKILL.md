---
name: ubiquitous-language
description: Extract, clarify, and maintain the canonical product language for the Iruda browser extension in UBIQUITOUS_LANGUAGE.md. Use when defining domain terms, resolving ambiguous names, aligning UI copy with code concepts, reviewing terminology, or discussing DDD and the domain model.
---

# Ubiquitous Language

Maintain a concise glossary for the Iruda Manifest V3 browser extension without turning platform implementation terms into product concepts.

## Workflow

1. Read `AGENTS.md`, `UBIQUITOUS_LANGUAGE.md`, `docs/ARCHITECTURE.md`, `DESIGN.md`, and the nearest retained subtree instructions.
2. Inspect the current conversation and relevant sources:
   - `public/manifest.json` and extension entry points
   - side panel and options UI
   - `src/background.ts`, `src/lib/extension.ts`, theme modules, locale messages, and focused QA contracts
3. Separate product language from platform language:
   - product concepts describe what users see or accomplish
   - platform concepts such as service worker, side panel, options page, permission, and storage describe runtime ownership
4. Flag synonyms, overloaded words, vague labels, and names that contradict the current product.
5. Propose one canonical term and aliases to avoid. Do not invent roadmap concepts or promote a term without user approval.
6. When the user approves a documentation change, merge it into `UBIQUITOUS_LANGUAGE.md`; preserve existing decisions and refine instead of replacing the file.
7. If an approved term changes code, UI copy, `AGENTS.md`, `docs/ARCHITECTURE.md`, or `DESIGN.md`, update all affected references in the same task.

## Glossary format

Use grouped tables:

```md
| Term | Definition | Aliases to avoid |
| --- | --- | --- |
| **Canonical term** | One-sentence definition. | Ambiguous alias |
```

Add relationship bullets and a `Flagged ambiguities` section only when they add useful precision.

## Rules

- Define what a term is in one sentence.
- Prefer user-visible product language over class or file names.
- Keep side panel, options page, service worker, Chrome API adapter, permission, and storage distinct.
- Do not treat a UI surface as a domain object unless the product gives it domain meaning.
- Report proposed, accepted, and unresolved terms separately.
- For documentation-only changes, inspect the diff. If code or runtime contracts change, run the affected project checks, using `npm run verify` for a full extension gate.
