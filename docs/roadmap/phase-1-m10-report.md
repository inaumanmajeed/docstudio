# Phase 1, M10 report: compile to the RDT

Branch `phase/1-core`. Scope was M10 only. M11 (metadata and trace) is next. References: `docs/reference/rdt-and-compile.md`, ADR 0016.

## Result

All M10 criteria pass locally. Linux CI is recorded at the end.

| #   | Criterion              | Result       | Evidence                                                                                                                                                                                                          |
| --- | ---------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| J1  | RDT contract           | Pass         | `rdt/types.ts`; a test serializes a tree and shows no `source`, `slot`, `componentScope`, `repeater`, `when`, `styleWhen` or `content` constructs remain; page dimensions with orientation and margins            |
| J2  | Pipeline               | Pass         | Stage failures for version, structure, duplicate ids, non-JSON data and invalid configuration return no tree; warnings continue; `error` policy returns a tree with `ok: false`                                   |
| J3  | Leaves                 | Pass         | Bound and literal runs and merging, all four policies, `when`, images, dividers (token color), shapes, page numbers, qr, barcode, named, inline and conditional styles                                            |
| J4  | Containers             | Pass         | Stack, row, grid and fixed properties and frames; section direction, tokens and style scoped to the section                                                                                                       |
| J5  | Repeaters              | Pass         | Three nested levels with `$index`, `$count`, `$parent` chains and `$root`, eight expected output nodes with exact text and unique ids; empty content for no rows, missing, null and wrong-type sources; row limit |
| J6  | Tables                 | Pass         | Cells, alignment and widths, computed column, hidden column and trimmed footer span, sum over `$rows`, three empty-state modes, options, `$parent` in cells                                                       |
| J7  | Components             | Pass         | A host repeater calling a wrapper component that calls a card with slot content: props in the caller scope, `$props` in the body, slot content seeing the wrapper's props, wrapper stack keeping style and width  |
| J8  | Determinism and purity | Pass         | 100 compiles of deep-frozen inputs give one canonical output; generated templates with arbitrary JSON data never throw; hostile keys; node budget                                                                 |
| J9  | Performance            | Pass         | Below; two budget tests                                                                                                                                                                                           |
| J10 | Governance             | Pass locally | Reference doc, ADR 0016, no comments                                                                                                                                                                              |

## Benchmarks

Median, macOS x64, Node 24, whole pipeline including validation and data checks (`validation/artifacts/benchmarks/core-m10-compile.json`):

| Case                                                                                                      | Rows  | Median  |
| --------------------------------------------------------------------------------------------------------- | ----- | ------- |
| Report: header, 6 column table with computed cells and footer total, conditional section, 50 row repeater | 500   | 2.4 ms  |
| Same                                                                                                      | 5,000 | 16.5 ms |

CI budgets: 150 ms for the 500 row report and 1,500 ms for the 5,000 row table.

## Findings and decisions

- **Validator and compiler agree.** A test that used `$props` and `$index` in places where they cannot exist was rejected by M7 validation, including inside a component whose slot content used `$index` outside a repeater. This is the intended behaviour; the tests were corrected, not the validator.
- **Component bodies share the data scope.** A component body sees the call site's current data item. Only `$props` and slots are component-specific. Documented, because it surprised the first version of my test.
- **Table rows are data, not nodes.** A table of 5,000 rows costs 5,000 small records rather than 5,000 trees.
- **Style sharing.** The style resolver's caching means nodes with the same resolution share one frozen object.
- **`as` alias unused.** The repeater `as` field is accepted by the schema but scopes are positional. Documented; no behaviour was invented for it.
- **Binder addition.** A `value` method was added to the binder for props, and collection items are now typed as mutable arrays to match the scope type.

No dependency or schema change. Binding trace, metadata and hashes are M11.

## CI

Linux CI run 46051345051 on `phase/1-core` (commit `1191ce9`): all jobs succeeded.
