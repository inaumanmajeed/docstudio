# Phase 1, M3 report: expression engine

Branch `phase/1-core`. Scope was M3 only: the expression engine promoted from the G6 proof of concept into `src/core/expr`, with formatter integration. M4 (configuration cascade) has not been started. References: `docs/reference/expressions.md`, ADR 0006 with its M3 update.

## Result

Every M3 acceptance criterion passes locally and on Linux CI (run 46041969603: policy, lint, typecheck, test, build and security all passed, including the performance budgets and the differential test on the runner).

| #   | Criterion                                                                                          | Result       | Evidence                                                                                                                                                                                                                                                                                                                                                             |
| --- | -------------------------------------------------------------------------------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Parse validates once and returns diagnostics with JSON Pointer paths; never throws                 | Pass         | `expr/expr.test.ts` "parsing": base-path pointers, unknown functions including host-object names, unexpected keys, wrong shapes, static path validation (11 malformed and 6 unsafe paths), limits, getters, revoked proxies, inherited-prototype objects; property test that arbitrary input never throws and that a result has either an expression or a diagnostic |
| C2  | All functions implemented; total, deterministic, side-effect free; limit abort returns `undefined` | Pass         | Arithmetic, comparison, logic, conditional, text, aggregate, invoice, formatter and scope suites; determinism over 100 evaluations; deeply frozen input unchanged; step-limit abort test                                                                                                                                                                             |
| C3  | Security                                                                                           | Pass         | No code evaluation (policy and lint), own-property lookups, `Map` formatter registry (`toString`, `hasOwnProperty`, `__proto__`, `valueOf` unreachable), throwing formatter becomes `FORMATTER_FAILURE`, diagnostics capped, `Object.prototype` never polluted across 500 random evaluations                                                                         |
| C4  | G6 tests carried over; differential test                                                           | Pass         | All 33 G6 tests are ported (59 tests in the suite now); `validation/g6-expressions/differential.test.ts` compares both engines on 1,500 random expression and data pairs                                                                                                                                                                                             |
| C5  | Reuse without leaking state                                                                        | Pass         | One evaluator over 1,000 rows plus interleaved failing rows; re-entrancy from a formatter; diagnostics and step counts do not leak                                                                                                                                                                                                                                   |
| C6  | Performance                                                                                        | Pass         | Table below; budget tests in `perf.test.ts`                                                                                                                                                                                                                                                                                                                          |
| C7  | Isolation and packaging                                                                            | Pass         | `tsconfig.core.json` still typechecks with no DOM and no Node types; no new dependency; package check 18 of 18; sizes below                                                                                                                                                                                                                                          |
| C8  | Docs, governance, CI, no comments                                                                  | Pass locally | `docs/reference/expressions.md`; `pnpm run verify` all steps; policy                                                                                                                                                                                                                                                                                                 |

## Benchmarks

Median milliseconds, macOS 15 x64, Node 24.20, expression `round(mul(quantity, number(price)), 2)` unless noted; raw data in `validation/artifacts/benchmarks/core-m3-expressions.json`; run with `pnpm run bench`.

| Case                                            | Rows    | Compiled evaluator              | G6 engine               | Native JavaScript |
| ----------------------------------------------- | ------- | ------------------------------- | ----------------------- | ----------------- |
| Per-row line total                              | 10,000  | 3.1 ms (309 ns/row)             | 70.3 ms (7,034 ns/row)  | 0.7 ms            |
| Per-row line total                              | 100,000 | 34.0 ms (340 ns/row)            | 686.6 ms (6,866 ns/row) | 7.8 ms            |
| Per-row conditional style                       | 100,000 | 13.9 ms (139 ns/row)            |                         |                   |
| Footer sum with per-item expression             | 100,000 | 29.0 ms (290 ns/row)            | 314.5 ms (3,145 ns/row) |                   |
| Parse an invoice-sized expression, 10,000 times |         | 53.8 ms (5.4 microseconds each) |                         |                   |

The compiled evaluator is about 20 times faster per row than the proof of concept on the per-row case and about 11 times on the aggregate, and within 4 to 5 times of hand-written JavaScript. Budgets in CI: 1,000 ms for 100,000 per-row evaluations, 1,000 ms for a 100,000-row footer sum, 1,000 ms for 10,000 parses, and a linearity check (10 times the rows costs under 20 times the time).

Bundle size (minified, gzip): all core exports 54.4 KB and 17.5 KB; parse and evaluate alone 13.4 KB and 4.7 KB.

## Where the speed came from

- Paths are parsed once at parse time into segments (the proof of concept re-split and re-matched every path on every evaluation).
- One evaluator keeps its state between calls (the proof of concept rebuilt about thirty closures per evaluation).
- Aggregates reuse one child scope across items, `$rows` is returned without copying, and equality is an iterative structural comparison instead of two `JSON.stringify` calls.
- `round` has a fast path for values clearly away from a half boundary, keeping the exact decimal method for the rest. The fast path took per-row time from 740 ns to 300 ns. An equivalence property test (20,000 random values and 20,000 values at and near half boundaries) pins the fast path to the exact method.

## Findings

- **Latent defect in the proof of concept's `round`.** The randomized comparison of the fast path against the exact method found that numbers JavaScript prints in exponent notation, such as `5.00001e-11` and `1e21`, produced `NaN` in the exact method (the code appended a second exponent to a string that already had one) and the result silently became 0. The G6 tests never exercised those magnitudes, and the G6 engine has the same defect. The exact method now shifts the decimal point with `toExponential`, and integers of 2^52 and above are returned unchanged (a second edge case found by another new property test near `Number.MAX_VALUE`). Regression tests cover both. The G6 record is annotated; the differential test restricts literals to ordinary magnitudes so it compares like with like.
- **Flaky property test.** An older rounding property used a tolerance that ignored double precision at magnitudes near 1e9. It was fixed rather than loosened blindly: the tolerance now scales with the magnitude.
- **Test artifacts.** Running the gate tests regenerated the committed Phase 0 evidence on every run. Gate tests and the package check now write to a temporary directory unless `DOCSTUDIO_ARTIFACTS_DIR` is set; CI sets it to an ignored folder and uploads that. Committed evidence changes only deliberately.

## Deviations and notes

- The plan's API listed `parseExpression` and `evaluateExpression`. Both exist, and `createEvaluator` was added as the intended path for repeated evaluation.
- Diagnostics from evaluation use severity `warning` (the result is `undefined`, evaluation continues) except limit problems, which are errors. Parse problems are errors.
- Built-in formatters (date, number, currency, percent, boolean) are not part of M3. The registry type and the `format` function are.
- The G6 proof of concept remains in `validation/` as a differential oracle and benchmark baseline.

No architecture change was needed and no dependency was added.
