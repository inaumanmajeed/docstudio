# 0009: Confirmed product decisions and Phase 1 core design choices

Status: accepted

## Context

Before Phase 1 the project owner confirmed ten decisions and a set of product defaults. This record maps each to where it is implemented, and records the small core design choices Phase 1 makes.

## Confirmed decisions

| #   | Decision                                                                                                             | Where it is realized                                                                               |
| --- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 1   | Arbitrary JSON data without a schema; JSON Schema optional (autocomplete, binding validation, type checks)           | Binding engine needs no schema. Schema-assisted checks are separate, optional functions (Phase 1). |
| 2   | Declarative expression AST for computed values, conditions and conditional styles; no JavaScript execution           | ADR 0006; promoted into `src/core` in Phase 1                                                      |
| 3   | Pipeline: template, config and data, then compile and resolve, then the Resolved Document Tree, then output adapters | `compile` in Phase 1; adapters from Phase 2                                                        |
| 4   | Core is framework-independent: no React, no DOM                                                                      | Boundary policy; `src/core` imports nothing                                                        |
| 5   | HTML/CSS is canonical; Chromium is the initial high-fidelity PDF adapter                                             | ADR 0003; Phase 2                                                                                  |
| 6   | Browser preview and browser print work without a backend                                                             | `core` and `render` are browser-safe; Phase 2 acceptance includes a no-backend preview             |
| 7   | Flow-first layout: stack, row, columns, grid and fixed-region containers                                             | Node types in the template schema (Phase 1); CSS emission in Phase 2                               |
| 8   | Templates, components, migrations and published versions are versioned and reproducible                              | Schema version, migrations and pinned composites in Phase 1; lifecycle in Phase 5                  |
| 9   | One npm package `docstudio` with subpath exports                                                                     | ADR 0002                                                                                           |
| 10  | The designer loads independently and never enters core or server bundles                                             | Boundary policy and package check                                                                  |

## Product defaults

Open-source developer platform; Node and Chromium service supported for high-fidelity PDF; English and RTL from the start; developers and non-technical users as eventual authors; designer developed incrementally starting with a functional inspector and JSON editor; own engine and designer with mature libraries for specialized functionality.

## Phase 1 core design choices

- TypeScript types for the template are written by hand as discriminated unions, and the JSON Schema is authored by hand. A conformance test generates templates from the types and checks the schema accepts them, and mutates them to check the schema rejects invalid ones. This avoids adding a code generation dependency. Revisit if drift appears.
- `compile` is synchronous and pure. Content hashing uses a small SHA-256 implementation in TypeScript over canonical JSON (sorted keys), so the core needs no platform crypto and stays synchronous. It is tested against published test vectors.
- `Intl` (an ECMAScript built-in, not a DOM API) is permitted in the core for date, number and currency formatting. Locale comes from configuration.
- Work limits use step and size counters, not timers, so results are deterministic.
- The component registry in the core holds schema and resolve facets only. Renderer and editor facets register in `render` and `designer`.
- Unresolved on purpose: Arabic-script PDF text layer (ADR 0004, Phase 2 investigation), and the release automation for `main` (ADR 0007, Phase 6).
