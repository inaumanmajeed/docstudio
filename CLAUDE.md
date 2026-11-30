# DocStudio: project contract

Design. Compose. Render.

This file is the entry point for everyone working in this repository. Focused rules live in `.claude/rules/`. Read the relevant rule file before changing the area it covers.

## Permanent requirements

These are never to be violated or relaxed.

1. No comments anywhere in the code base. No line comments, block comments, doc comments, shell or YAML comments, HTML comments, or suppression directives. Code must be self-explanatory through names and structure; rationale belongs in `docs/` and ADRs. Enforced by `pnpm run policy`, the editor guard and CI.
2. No em dash characters in any repository text, commit message or pull request.
3. No references to authorship tooling, assistants or generated content in any repository text, commit message or pull request.
4. The canonical project root is `/Users/nauman/Desktop/PDFBUILDER`. Never create or use a nested project directory. The GitHub repository is named `docstudio`; the local folder name does not need to match. The product name is DocStudio and the npm package and repository identifier is `docstudio`. Never mix in previous names.
5. The product is published as ONE npm package named `docstudio`. Internal modules (`core`, `render`, `designer`, `pdf`, `server`) are folders under `src/` exposed as subpath exports. Never publish scoped or additional packages. Never introduce a second publishable `package.json`.
6. Nothing is published without explicit authorization.
7. `main` contains ONLY the build that will be published: the contents `npm pack` would ship (`dist/`, `package.json`, `README.md`, a license file). No source code, tests, scripts, documentation, workflows, configuration, validation work or any other code is ever pushed to `main`. All of that lives on phase and development branches. `main` changes only through an explicitly authorized release. Enforced by the editor guard, `pnpm run policy:main` and CI.

## Identity

DocStudio is a declarative visual document composition and rendering engine: visual template design, structured document schemas, dynamic data binding, expressions, reusable components, document compilation, layout processing and multi-format rendering. Templates are stored as JSON, and arbitrary JSON data is merged into them to produce HTML, print output and PDF. It is not exclusively a PDF generator, a hospital reporting tool, a form builder or a React component library.

Hospital reports are the first validation use case, not the architecture. Invoices, receipts, certificates, forms, labels, statements and business documents must work through templates and extensions. Nothing in `core`, `render` or `designer` may assume a domain.

Approved architecture (settled, do not reopen without a concrete technical blocker backed by evidence):

- Pipeline: migrate, validate, resolve config, expand components, bind and evaluate, produce a Resolved Document Tree (RDT), render to HTML/CSS, hand to an output adapter.
- Layout: flow by default (stack, row, grid); absolute positioning only inside fixed regions; page-level size, margins, header, footer, background.
- Expressions: one declarative AST. No textual language in the MVP. Never evaluate JavaScript.
- Output: HTML/CSS is canonical. Server-side Chromium through Playwright is the primary PDF path. Browser print is the fallback. We do not build our own pagination or layout engine.
- Right-to-left (Arabic, Urdu) is supported architecturally from the start. Launch languages: English, Arabic, Urdu.
- Designer: React, custom canvas, built on the shared renderer, with `@dnd-kit/core` for insert and reorder (ADR 0005).
- Templates are versioned. Published versions are immutable. Reusable components are pinned by version.
- Distribution: one npm package, subpath exports, ESM only, one pinned runtime dependency (`@cfworker/json-schema`, ADR 0008), optional peers for React and Playwright.

## Current phase

All roadmap phases (0 to 6) are accepted. The project is in the release stage: nothing is published, and a release needs the owner's decisions and explicit authorization (`docs/release/checklist.md`). Full status, what exists, pending items and environment notes: `docs/roadmap/handoff.md`. The owner accepted Phase 6 without reviewing it, so `docs/roadmap/owner-review.md` lists every limitation, unverified item and release decision for re-approval. When the owner says "get ready", read the handoff, that register, `docs/roadmap/phase-6-report.md` and the checklist, check `git status` and the branch, report the state, then ask the owner to approve or change each register item and record the answers in the register before doing anything else. Do not begin release work until the owner has completed that review.

Roadmap: `docs/roadmap/phases.md`.

## Repository structure

```
src/index.ts       package root entry: core and render, plus renderDocument (ADR 0045)
src/core           schema, validation, migration, config, binding, expressions, compile
src/render         RDT to HTML/CSS
src/designer       React visual editor
src/pdf            browser-safe PDF client surface
src/server         Node-only PDF service (Playwright, Chromium)
examples/          consumer fixtures (private)
validation/        temporary Phase 0 spikes and evidence (private)
scripts/policy/    repository policy checks and editor guard hooks
scripts/           verification and packaging checks
docs/              architecture, development, roadmap, validation, decisions
tests/             cross-module tests
```

Published entry points: `docstudio`, `docstudio/core`, `docstudio/render`, `docstudio/designer`, `docstudio/pdf`, `docstudio/server`.

## Module dependency direction

```
core      imports nothing; no React, DOM, browser or Node-only APIs
render    core
designer  core, render, pdf (browser-safe print helper), React (optional peer)
pdf       core; browser-safe; never Playwright or Node built-ins
server    core, render, pdf; Node and Playwright (optional peer) only; never React
index     core, render
```

Modules import each other only through the target module's `index`. No cycles, no deep imports, no self-imports through the package name. Details: `.claude/rules/architecture.md` and `.claude/rules/packaging.md`. Enforced by `pnpm run policy`.

## Commands

```
pnpm install --frozen-lockfile   install from the lockfile
pnpm run verify                  full local verification (mirrors CI)
pnpm run policy                  comments, em dashes, attribution, secrets, structure, boundaries, manifest
pnpm run package:check           build, pack, install into a clean consumer, resolve, type-check, bundle
pnpm run licenses                dependency license check
pnpm run lint | format:check | typecheck | test | build
pnpm run audit:deps              dependency vulnerability audit
```

## Standards in brief

- Strict TypeScript, no `any`, no unsafe assertions, discriminated unions with exhaustive handling. See `.claude/rules/typescript.md`.
- Treat templates and data as untrusted. No `eval`, no `new Function`, no raw HTML, whitelisted CSS only, no uncontrolled network access, bounded recursion and size. See `.claude/rules/security.md`.
- Tests accompany every change. Never weaken a test to make it pass. See `.claude/rules/testing.md`.
- Conventional Commits, phase and development branches, `main` reserved for the published build. See `.claude/rules/git-workflow.md`.
- Pin and lock dependencies; permissive licenses only (MIT, Apache-2.0, BSD, ISC, OFL for fonts). The published package has one runtime dependency (`@cfworker/json-schema`); any other needs an ADR.

## Documentation center

The product documentation lives in `docs/center/` and is served at `/docs` by the example host. Every change to a feature, a setting, a public API or the UI updates it in the same commit. Rules and checks: `.claude/rules/docs-center.md`, `pnpm run docs:check`.

## Workflow

Before implementing: read the phase scope, inspect existing code, confirm the branch, review module contracts, identify tests, then make the smallest correct change.

After implementing: update the documentation center, run `pnpm run verify`, review the diff, check for unrelated changes, and commit with a Conventional Commit message.

## Phase discipline

Implement only the current phase. Do not start the next phase until the current one is accepted by the user. An accepted phase branch becomes the base of the next phase; nothing from a phase branch is merged into `main`. Do not silently change the schema. Do not expand scope without evidence. See `.claude/rules/phase-discipline.md` and `.claude/rules/quality-gates.md`.

## Skills, commands and reviewers

Skills in `.claude/skills/`: `phase-execution`, `phase-0-validation`, `architecture-review`, `test-and-verify`, `document-rendering-validation`, `pr-preparation`.

Commands in `.claude/commands/`: `/verify`, `/phase-status`, `/phase-execute`, `/architecture-check`, `/pr-check`, `/phase-0`.

Reviewer agents in `.claude/agents/`: `test-reviewer`, `security-reviewer`, `architecture-reviewer`, `rendering-reviewer`.

Guard hooks (`.claude/settings.json`) block force pushes, any push to `main`, pull requests into `main` from non-release branches, commits on `main`, invalid commit messages, and policy violations (including comments) in written files. Local git hooks live in `.githooks/` and are enabled with `git config core.hooksPath .githooks`.
