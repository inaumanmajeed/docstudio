# 0038 Documentation center in the example host

Status: Accepted

## Context

The product needs a complete manual (UI architecture, user guide, developer reference) that stays accurate as the code changes. Adding a documentation application to the published package would break the single package, size budget and no extra dependency rules.

## Decision

The documentation center is private content and code outside the package: Markdown under `docs/center/`, a React reader under `examples/host/src/docs/`, served by the example host at `/docs`. The API reference is generated from the exported TypeScript source by `scripts/docs/extract-api.ts` into `docs/center/api.generated.json` and merged with hand written purposes in `docs/center/api-notes.json`. Code examples are real files in `examples/docs/src/` that are type-checked and executed by tests. Screenshots are captured from the real designer by `scripts/docs/capture-screenshots.ts`.

## Consequences

- The published package, its entry points and size budgets are unchanged.
- A stale reference, a missing note, a broken link, a missing example or an undocumented toolbox component fails `pnpm run docs:check`.
- Changes to features, settings, public API or UI must update the center in the same commit (`.claude/rules/docs-center.md`).
- The reader is bundled on request by esbuild and needs no extra runtime dependency.
