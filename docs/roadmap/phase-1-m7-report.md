# Phase 1, M7 report: semantic validation

Branch `phase/1-core`. Scope was M7 only. M8 (migrations) has not been started. References: `docs/reference/semantic-validation.md`, ADR 0013.

## Result

All M7 criteria pass locally (`pnpm run verify`, see below). Linux CI is recorded at the end.

| #   | Criterion              | Result       | Evidence                                                                                                                                                                                                                                |
| --- | ---------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1  | Unique ids and aliases | Pass         | `semantic.test.ts`: duplicates across nested children, header, body and component slots reported at the second occurrence naming the first; duplicate import aliases                                                                    |
| G2  | Types and components   | Pass         | Node types missing from a registry, component refs without an import, imported refs accepted, unused imports warned                                                                                                                     |
| G3  | Expressions            | Pass         | One bad expression placed at every site (content, `when`, `styleWhen`, repeater and table sources, `qr` value, cell, `visible`, footer expression) and nine exact pointers asserted; formatter name warning with and without a registry |
| G4  | Scope use              | Pass         | Repeater and table scopes, nesting three deep, `empty` content outside the item scope, footers without `$index`, the `of` scope, fallbacks, `$props` allowed only on request, `$parent` depth                                           |
| G5  | Frames                 | Pass         | Allowed on direct children of `fixed`; nested and top-level frames are errors; a frameless child warns                                                                                                                                  |
| G6  | Tables                 | Pass         | Duplicate column ids, percent total, footer span, empty footer cell, and a consistent table with no diagnostics                                                                                                                         |
| G7  | Styles                 | Pass         | Undefined `styleRef` warns and does not invalidate; an inherited name like `constructor` is not accepted as a style                                                                                                                     |
| G8  | Limits and robustness  | Pass         | Diagnostics cap with truncation marker; 200 generated templates never throw and every pointer is a JSON Pointer; 40-deep tree handled; budget test                                                                                      |
| G9  | Governance             | Pass locally | Reference doc, ADR 0013, no comments, policy clean                                                                                                                                                                                      |

## Benchmarks

Median, macOS x64, Node 24 (`validation/artifacts/benchmarks/core-m7-semantic.json`):

| Template  | Nodes | Median  |
| --------- | ----- | ------- |
| small     | 259   | 0.66 ms |
| realistic | 1,555 | 4.1 ms  |
| large     | 9,331 | 26 ms   |

About 2.8 microseconds per node. CI budgets: 100 ms and 300 ms for the 1,555 and 9,331 node templates.

## Findings and decisions

- **Parser pointers are more precise than the site.** A bad function is reported at `.../when/fn` rather than `.../when`. The parser's pointers are kept as the single source of truth.
- **Static scope checks only.** The pass flags paths that can never resolve (for example `$index` at the top level). Whether data exists at run time is left to binding.
- **Combined entry point.** `validateTemplate` narrows the input with the structural type guard, avoiding a type assertion; the failure path re-runs the structural check to collect diagnostics, so the success path validates once.
- **Component refs match imports.** The schema gives both the import `ref` and the node `ref` the same `name@version` pattern, so a node's `ref` must equal an import's `ref`.
- **Seven new diagnostic codes:** `DUPLICATE_ID`, `UNKNOWN_COMPONENT`, `UNUSED_IMPORT`, `SCOPE_VIOLATION`, `FRAME_OUTSIDE_FIXED`, `FRAME_MISSING`, `INVALID_TABLE`.
- **Test authoring mistakes fixed:** my first frame test contained a tangled expectation and my pointer expectations ignored the parser's `/fn` suffix. Both were corrected; no production behaviour was changed to satisfy a test.

No dependency, schema or architecture change.

## CI

Linux CI run 46047645741 on `phase/1-core` (commit `40a2f06`): security, typecheck, policy, test, lint and build all succeeded.
