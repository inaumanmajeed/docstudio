# Phase 1, M5 report: binding scopes and missing-data policies

Branch `phase/1-core`. Scope was M5 only: the binding layer (scopes, classification, the four policies, fallbacks, text segments, collections, trace) and data bounds checking. M6 (registry contracts and built-in formatters) has not been started. References: `docs/reference/binding.md`, ADR 0011.

## Result

Every M5 acceptance criterion passes locally. Linux CI status is recorded at the end of this report.

| #   | Criterion                                             | Result       | Evidence                                                                                                                                                                                                                                                                                                                                                                                |
| --- | ----------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | Scopes and cursor; nested repeaters three levels deep | Pass         | `binding/scopes.test.ts`: a three-level order, line, part structure resolving `$parent`, `$parent.$parent`, `$index`, `$count`, `$root` and `$props` at each level; cursor reuse; `enterItem` and `enterProps`; out-of-range index                                                                                                                                                      |
| E2  | Classification for text and collections               | Pass         | `binding/binder.test.ts`: absent key, null, empty string, empty array, non-empty array, object, string, number, boolean for text; missing, null, empty, present, wrong type for collections; classification also in the trace                                                                                                                                                           |
| E3  | Policies                                              | Pass         | A full state-by-policy matrix (each of four policies against missing, null, empty string, empty array, non-empty array and object), exact diagnostic codes, severities, pointers, text and `failed` flags; per-call override; custom and default placeholder                                                                                                                            |
| E4  | Fallbacks                                             | Pass         | Replace only `undefined` (`null`, `""`, `0`, `false` kept), chains, policy applied after the fallback, `usedFallback` in the trace                                                                                                                                                                                                                                                      |
| E5  | Text segments                                         | Pass         | Mixed literals and bindings, numbers and booleans displayed, per-segment policy, aggregate state and failure, empty list, formatter output                                                                                                                                                                                                                                              |
| E6  | Trace                                                 | Pass         | Seven-entry trace with every field checked; preview truncation; cap with `traceTruncated`; empty and identical results when off                                                                                                                                                                                                                                                         |
| E7  | Arbitrary data                                        | Pass         | `binding/data.test.ts`: eight data shapes with no schema, 20,000 rows with `id` and `type` fields accepted, every limit, non-JSON with pointer, cycles and 10,000-level nesting, hostile keys, never throws for arbitrary values; 600 random cases that binding never throws and that `failed` implies an error diagnostic and that `blank` and `placeholder` never emit `MISSING_DATA` |
| E8  | Performance and governance                            | Pass locally | Table below; five budget tests; `pnpm run verify` all steps (396 tests)                                                                                                                                                                                                                                                                                                                 |

## Benchmarks

Median times, macOS 15 x64, Node 24.20, 100,000 rows with a reused cursor; raw data in `validation/artifacts/benchmarks/core-m5-binding.json`; run with `pnpm run bench`.

| Case                                             | Median  | Per item       |
| ------------------------------------------------ | ------- | -------------- |
| Text, present value                              | 6.4 ms  | 64 ns          |
| Text, missing value, `placeholder`               | 8.2 ms  | 82 ns          |
| Text, null value, `placeholder`                  | 8.5 ms  | 85 ns          |
| Text, computed value                             | 12.0 ms | 120 ns         |
| Text, four segments                              | 27.2 ms | 272 ns         |
| Collection, present array                        | 7.9 ms  | 79 ns          |
| Text, missing value, `warn` (diagnostics capped) | 12.3 ms | 123 ns         |
| Text, present value, trace on (entries capped)   | 10.2 ms | 101 ns         |
| `checkJsonData`, 600,000 values                  | 24.1 ms | 241 ns per row |

CI budgets: 300 ms for 100,000 text bindings, 500 ms for 100,000 `warn` bindings, 800 ms for 100,000 four-segment texts, 300 ms for 100,000 collection sources, 1,000 ms for the 600,000-value data check.

Bundle size (minified, gzip): all core exports 69.4 KB and 22.4 KB; parse plus binder alone 16.6 KB and 5.8 KB.

## Design notes

- The binder holds one evaluator, one collector and one optional trace list. A bound value costs one evaluation, one classification and one small result object. Nothing is allocated for diagnostics unless one is produced, and the trace branch is skipped entirely when off.
- Collection sources return the source array itself. The binder never copies rows.
- The data check reuses the template JSON scan with the template-node count switched off. Without that switch, a dataset with more than 5,000 objects carrying `id` and `type` strings would have been rejected as an oversized template.

## Changes to earlier milestones

- `PathNode` now keeps its original path text (`source`) and `Expression` keeps its base pointer, so diagnostics and traces can name the binding.
- A new limit, `maxTraceEntries` (default 10,000, ceiling 1,000,000).
- Two diagnostic codes, `MISSING_DATA` and `WRONG_TYPE`.
- `isTruthy` is exported.

## Findings and decisions

- **Classification is explicit, not incidental.** The policy table is fixed in the plan and the ADR before code, so the tests encode a decision instead of whatever the code happened to do. The trace exposes the classification.
- **Empty collections are not missing data.** Reporting an empty array as missing would make every table with no rows warn. Empty states are the table's job.
- **Wrong type is independent of the policy.** A data mistake must stay visible even under `blank` and `placeholder`.
- **One test expectation was wrong.** I had expected the traced path to evaluate a fallback formatter twice, but the traced raw lookup deliberately excludes the fallback. The test now checks what is observable (an empty trace and identical results when tracing is off).
- **A lint rule flagged a test key.** An object key named `big` collided with the deprecated `String.prototype.big` because the parameter type includes `string`. Renamed.

## Deviations and notes

- A per-binding policy override stored in the template is not in schema v1; the policy is overridable per call and from the effective configuration. Recorded in ADR 0011.
- Schema-assisted binding checks (autocomplete, path validation against a data schema) remain M13.
- The playground gained a fourth panel for binding and policies (`pnpm run playground`, http://127.0.0.1:4173/): choose a policy and see the text, diagnostics and trace for sample segments.

No architecture change was needed and no dependency was added.

## CI

Linux CI run 46045418511 on `phase/1-core` (commit `4ca82ee`): policy, lint, typecheck, test, build and security all succeeded.
