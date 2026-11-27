# Phase 1, M13 report: schema-assisted checks

Branch `phase/1-core`. Scope was M13 only. References: `docs/reference/schema-assist.md`, ADR 0017.

## Result

All M13 criteria pass locally. Linux CI is recorded at the end.

| #   | Criterion                                  | Result       | Evidence                                                                                                                                                                                                                                                                         |
| --- | ------------------------------------------ | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1  | `inferDataSchema`                          | Pass         | `schema-assist.test.ts`: types, properties, required, items, integer folded into number, type unions, required intersection across rows, scalars and empty containers, sampling limit, hostile keys as data, 100-level nesting, 300 random JSON values stable and never throwing |
| M2  | `listBindingPaths` and `resolveSchemaPath` | Pass         | Exact 15-path ordered listing, bounds on count and depth, skipped inexpressible names, rejection of non-relative paths                                                                                                                                                           |
| M3  | `checkBindings`                            | Pass         | Unknown paths with suggestions, wrong-type text and sources, repeaters, tables, `$parent` chains, `$rows`, aggregate `of`, conditions, styles, fallbacks, props, slots, qr, page regions; exact pointers                                                                         |
| M4  | Untrusted schemas                          | Pass         | Untyped and partial schemas silent, hostile schema content, 200 random schemas never throw                                                                                                                                                                                       |
| M5  | Advisory only                              | Pass         | `validateTemplate` adds only warnings; compile tree, template hash, tree hash and `ok` identical with and without a schema                                                                                                                                                       |
| M6  | Governance                                 | Pass locally | Benchmark below, budgets, reference, ADR 0017, no comments                                                                                                                                                                                                                       |

## Benchmarks

Median, macOS x64, Node 24 (`validation/artifacts/benchmarks/core-m13-schema-assist.json`):

| Case                    | Size                | Median |
| ----------------------- | ------------------- | ------ |
| Infer, default sampling | 100,000 rows        | 7.1 ms |
| Infer, full scan        | 100,000 rows        | 708 ms |
| Check bindings          | 1,555-node template | 6.8 ms |

CI budgets: 200 ms and 3 s for inference, 150 ms for checking.

## Findings and decisions

- **Two wrong expectations in my own tests.** I expected `required` to be empty after merging rows that all contain the key `a`; it correctly contains `a`. The aggregate `of` expression is reported at `.../expr/of`, which is more precise than the cell. Tests were corrected, not the code.
- **Strict only where the schema is strict.** An object schema with no listed properties is treated as unknown rather than empty, so partial schemas stay quiet.
- **Sampling default.** Inference reads 1,000 items per array unless told otherwise, which keeps the cost flat for large datasets; the full scan is available.
- **Components skipped.** Their data scope depends on the call site, so checks cover only the host template, including the props passed to components.

New diagnostic codes: `UNKNOWN_BINDING`, `BINDING_TYPE`. No dependency, schema or architecture change.

## CI

Linux CI run 46053571859 on `phase/1-core` (commit `05d690b`): all jobs succeeded.
