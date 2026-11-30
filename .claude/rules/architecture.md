# Architecture rules

## Module responsibilities

All modules ship inside the single `docstudio` package as folders under `src/`.

- `core`: template schema and types, validation, schema versioning and migration, configuration resolution, binding, expression evaluation, component registry contracts, composite expansion, compilation, RDT. Pure functions over JSON. No React, DOM, browser APIs or Node-only APIs. It runs unchanged in Node, browsers and workers.
- `render`: RDT to HTML and CSS for `screen`, `print` and `pdf` targets. Escapes all text. Serializes only whitelisted style properties. Never imports the designer.
- `designer`: React editor. Edits the template tree through commands (patch-based history). Reuses `render` for the canvas so preview and output share code, and `pdf` for the browser print helper.
- `pdf`: browser-safe client surface for requesting PDFs. Never imports Playwright or Node built-ins.
- `server`: Node-only PDF service around Playwright and Chromium. Owns queueing, limits and font loading. Never imports React or the designer.

## Direction

`core` imports nothing. `render` imports `core`. `designer` imports `core`, `render` and `pdf` (the browser-safe printing helper only, ADR 0043). `pdf` imports `core`. `server` imports `core`, `render` and `pdf`. The root entry imports `core` and `render`. Imports across modules go through the target module's `index` only. `pnpm run policy` fails on violations, deep imports and self-imports through the package name.

## Approved design principles

- The RDT is the single contract between compilation and output. It is plain serializable JSON with no bindings, conditions or repeaters left.
- Flow layout is the default. Coordinates are valid only inside fixed regions.
- One expression AST serves text, conditions, computed values, aggregates and conditional styles.
- Component facets are registered separately: schema and resolve (core), HTML renderer (render), editor (designer). A server render must never import designer code.
- Host applications integrate through interfaces (storage, assets, data schema, formatters, components), never through mandatory dependencies.

## Prohibited

- Domain knowledge (patients, invoices, orders) in `core`, `render` or `designer`.
- Global mutable state shared across renders.
- Direct network access from `core` or `render`.
- Introducing a new module, a new published package, a new output engine or a layout engine without an accepted ADR.
- Reopening settled decisions listed in the project contract without a concrete blocker and evidence.

## Changing the architecture

Use the `architecture-review` skill. Prefer the smallest change. Record material decisions as ADRs in `docs/decisions/`.
