# Phase 1, M8 report: migrations

Branch `phase/1-core`. Scope was M8 only. M9 (composite expansion) has not been started. References: `docs/reference/migrations.md`, ADR 0014.

## Result

All M8 criteria pass locally. Linux CI is recorded at the end.

| #   | Criterion                  | Result       | Evidence                                                                                                                                                                                                                                                                                                                                                           |
| --- | -------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| H1  | Version parsing            | Pass         | `migrate.test.ts`: valid forms, fourteen rejected forms (short, long, leading zero, prerelease, prefix, spaces, oversize, non-strings), ordering including 1.10 above 1.9, formatting                                                                                                                                                                              |
| H2  | Registry                   | Pass         | Duplicate source, four malformed or non-increasing ranges, lookup of `constructor` returns nothing                                                                                                                                                                                                                                                                 |
| H3  | Chain                      | Pass         | Two-step chain with exact applied list, mid-chain start, current template copy, explicit target, no overshoot, 64-step cap                                                                                                                                                                                                                                         |
| H4  | Safety                     | Pass         | Deeply frozen input migrates without error and is unchanged; independent copy; idempotent; throwing migration without message leak; NaN, Infinity and over-deep outputs rejected; sloppy version stamp overridden; 50,000-level input rejected by limits; `__proto__` and `constructor` keys kept as data with no pollution; 100,000-level clone without recursion |
| H5  | Rejections                 | Pass         | Future major, newer minor warning, gap (three cases), invalid and missing versions, non-objects                                                                                                                                                                                                                                                                    |
| H6  | Fixtures and properties    | Pass         | The 0.8.0 to 0.9.0 to 1.0.0 fixture chain produces a template that passes `validateTemplate`; 400 random objects with random versions: never throws, input untouched, second run applies nothing                                                                                                                                                                   |
| H7  | Performance and governance | Pass locally | Below; reference doc; ADR 0014                                                                                                                                                                                                                                                                                                                                     |

## Benchmarks

Median, macOS x64, Node 24, one-step migration (`validation/artifacts/benchmarks/core-m8-migration.json`):

| Template  | Nodes | Median |
| --------- | ----- | ------ |
| small     | 259   | 2.0 ms |
| realistic | 1,555 | 13 ms  |
| large     | 9,331 | 85 ms  |

About 9 microseconds per node. Budgets: 250 ms and 600 ms for the 1,555 and 9,331 node templates.

## Findings and decisions

- **The shipped chain is empty.** Schema 1.0.0 is the first version, so there is nothing real to migrate. The mechanism is proven on fixture migrations; the first schema change must add a real migration and an ADR. A synthetic built-in would imply a schema that never existed.
- **Messages from migrations are not echoed.** A thrown message could carry document content, so only the step versions appear in the diagnostic.
- **Gap is an error.** Silent pass-through would hide a missing migration; an identity migration is the explicit way to say nothing changes.
- **Iterative clone added to core** (`cloneJson`) because the repository had only a test-fixture clone. It preserves own `__proto__` keys as data using property definition.
- **Test typing.** Non-object migration outputs cannot be expressed without type assertions, so the invalid-output test covers NaN, Infinity and over-depth values; the runtime guard also rejects other non-JSON values.
- **Criteria timing.** The M8 acceptance table was committed together with the implementation rather than before it, unlike earlier milestones; the content was decided before coding.

New diagnostic codes: `INVALID_VERSION`, `UNSUPPORTED_VERSION`, `NEWER_VERSION`, `MIGRATION_GAP`, `MIGRATION_FAILED`. No dependency, schema or architecture change.

## CI

Linux CI run 46048727871 on `phase/1-core` (commit `2eef250`): security, build, typecheck, policy, test and lint all succeeded.
