# Phase 1 completion report: core engine

Branch `phase/1-core`. Scope: `src/core` and its entry points `docstudio/core` and `docstudio`. Plan: `phase-1-plan.md`. Milestone reports: `phase-1-m1-report.md` to `phase-1-m14-report.md`. Nothing was merged to `main`, nothing was published, and no tags were created.

## Summary

The core engine turns a template, an optional configuration and arbitrary JSON data into a Resolved Document Tree with metadata, hashes, diagnostics and an optional binding trace. It is pure, deterministic, bounded and framework independent, and it runs unchanged in Node and Chromium. Fourteen milestones were delivered in order, each with acceptance criteria written first, tests, benchmarks with budget tests, reference documentation, a report and green Linux CI.

Final local verification: `pnpm run verify` passes every step (policy, main contents, licenses, format, lint, both typechecks, tests, build, package check 19 of 19, dependency audit). The suite has 622 tests.

## Milestones

| Milestone | Delivered                                                                        | Linux CI run      |
| --------- | -------------------------------------------------------------------------------- | ----------------- |
| M1        | Foundations: diagnostics, limits, JSON pointer, canonical JSON, SHA-256, hashing | 46037074382       |
| M2        | Schema v1, types, structural validation behind a validator port                  | 46039706288       |
| M3        | Expression engine promoted from the G6 spike                                     | 46041969603       |
| M4        | Configuration cascade, tokens, themes, locks                                     | 46044158727       |
| M5        | Binding scopes and missing-data policies, trace                                  | 46045418511       |
| M6        | Registry contracts, built-ins, formatters                                        | 46046581818       |
| M7        | Semantic validation                                                              | 46047645741       |
| M8        | Migrations                                                                       | 46048727871       |
| M9        | Composite expansion, slot node                                                   | 46049900263       |
| M10       | Compile to the RDT                                                               | 46051345051       |
| M11       | Metadata, hashes, trace                                                          | 46052081559       |
| M12       | Reference documents and golden tests                                             | 46052725881       |
| M13       | Schema-assisted checks                                                           | 46053571859       |
| M14       | Packaging, budgets, documentation, hardening                                     | see end of report |

## Acceptance criteria

| #   | Criterion                                                                                                                             | Result | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Pure and deterministic: 100 compiles byte-identical, inputs never mutated                                                             | Pass   | `compile/compile.test.ts` (100 compiles of deep-frozen inputs, one canonical output), `tests/golden.test.ts` (100 compiles of each reference document), `compile/meta.test.ts` (identical metadata across 100 runs); migrations and expansion tested with frozen inputs                                                                                                                                                                                                                                                                              |
| 2   | Arbitrary JSON: at least five structurally different datasets with no schema; a schema only adds diagnostics                          | Pass   | `compile.test.ts` compiles seven data shapes (object, array, null, number, string, nested, array of arrays); `schema-assist.test.ts` shows identical tree, hashes and `ok` with and without `dataSchema`                                                                                                                                                                                                                                                                                                                                             |
| 3   | Never throws: property tests with arbitrary JSON as template and as data                                                              | Pass   | `tests/hostile-compile.test.ts`: 500 runs with arbitrary JSON as template, data and configuration, 500 runs of mutated valid templates; 150 generated templates with arbitrary data in `compile.test.ts`; property tests in every milestone                                                                                                                                                                                                                                                                                                          |
| 4   | Reference documents: flow report (500 rows, repeater, totals, conditional section), fixed certificate, RTL variant, G6 invoice totals | Pass   | `tests/golden.test.ts` and `tests/golden/*`: four reviewed goldens plus a 500 row variant with the footer total checked against an independent calculation; invoice totals 550.99, 55.10, 601.09; Arabic and Urdu text intact with direction on page and sections                                                                                                                                                                                                                                                                                    |
| 5   | Expressions: every function tested; G6 tests carried over; no `eval`; limits; a limit abort returns `undefined`                       | Pass   | `expr/expr.test.ts` (58 tests covering all 36 functions); the 33 G6 tests remain in `validation/g6-expressions` and run in every verify together with the differential test against the new engine; no `eval` or `new Function` in `src` (policy and lint reject them; the CSP browser test proves eval is blocked in the page); limit aborts return `undefined` for the whole result (`expr.test.ts`, `binder.test.ts`, `hostile-compile.test.ts`)                                                                                                  |
| 6   | Validation: every diagnostic code tested; hostile corpus yields diagnostics within limits                                             | Pass   | `tests/diagnostic-catalog.test.ts` produces all 43 codes from real scenarios and checks `docs/reference/diagnostics.md`; `validation/hostile.test.ts` (structure) and `tests/hostile-compile.test.ts` (whole pipeline): prototype keys, 10,000-level nesting, oversized strings and arrays, duplicate ids, unknown functions and component types, hostile styles, multiplying repeaters, step exhaustion, all within time limits                                                                                                                     |
| 7   | Migrations: chain on read, input untouched, idempotent, future major rejected, fixture per migration                                  | Pass   | `migration/migrate.test.ts` (23 tests): fixture chain 0.8.0 to 0.9.0 to 1.0.0 validates, frozen input, idempotence by property test, `UNSUPPORTED_VERSION` for a future major                                                                                                                                                                                                                                                                                                                                                                        |
| 8   | Configuration: cascade order, locks, tokens, themes, unknown tokens                                                                   | Pass   | `config/cascade.test.ts`, `locks.test.ts`, `styles.test.ts`, `application.test.ts`, `page.test.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 9   | Binding policies against missing, null, empty string, empty array, wrong type, with trace                                             | Pass   | `binding/binder.test.ts`: full classification by policy matrix with exact diagnostics and trace entries                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 10  | Composites: pins, props, slots, depth and cycles, missing version, dependency extraction                                              | Pass   | `composite/composite.test.ts` (18 tests) and compile tests with nested components                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 11  | Performance budgets with headroom                                                                                                     | Pass   | See Performance below; budget tests in `src/core/perf.test.ts` run in CI; the schema test forbids `oneOf` so the pathological pattern cannot return                                                                                                                                                                                                                                                                                                                                                                                                  |
| 12  | Packaging: no React, DOM or Node built-ins in core; recorded gzip budget; Node and Chromium; single pinned runtime dependency         | Pass   | `package:check` 19 of 19: the core bundle contains no `node:` specifier and resolves in browser and Node bundles; `core entry stays within the recorded size budget` (106,453 B minified of 122,880; 34,486 B gzip of 40,960); `validation/core-browser.test.ts` and `core-browser-compile.test.ts` run the bundle in Chromium with a strict CSP and the network blocked and match Node exactly (trees, metadata and hashes of the four reference documents); the only runtime dependency is `@cfworker/json-schema` 4.1.6, pinned, on the allowlist |

## Performance

Median on macOS x64, Node 24, from `validation/artifacts/benchmarks/core-m*.json`. CI budgets are several times looser and are enforced by `src/core/perf.test.ts`.

| Operation                              | Size            | Median          | CI budget          |
| -------------------------------------- | --------------- | --------------- | ------------------ |
| Structural validation                  | 1,555 nodes     | 54 ms           | 250 ms             |
| Semantic validation                    | 1,555 nodes     | 4.1 ms          | 100 ms             |
| Expression evaluation                  | one row         | 0.31 to 0.34 us | harness budgets    |
| Binding a text value                   | one value       | 64 ns           | 300 ms per 100,000 |
| Format a currency value                | one call        | 1.0 us          | 600 ms per 100,000 |
| Migration, one step                    | 1,555 nodes     | 13 ms           | 250 ms             |
| Component expansion                    | 2,000 instances | 12 ms           | 400 ms             |
| Compile, 500 row report, tree hash off | 500 rows        | 2.4 ms          | 150 ms             |
| Compile, 500 row report, default       | 500 rows        | 7.2 ms          | 150 ms             |
| Compile, 5,000 row table, default      | 5,000 rows      | 51.9 ms         | 1,500 ms           |
| Infer a data schema                    | 100,000 rows    | 7.1 ms          | 200 ms             |

## Decisions recorded

ADRs 0008 to 0017 in `docs/decisions/`: validator choice, confirmed decisions, configuration cascade and locks, binding and missing data, registry and formatters, semantic validation, migrations, the slot node and component expansion, the RDT shape, and the optional data schema subset.

## Known limitations and follow-ups

- **Schema change.** One node type, `slot`, was added during Phase 1 (ADR 0015). The schema version remains 1.0.0 because nothing has been released; after a release any node type change needs a version bump and a migration.
- **No real migration yet.** The shipped chain is empty because 1.0.0 is the first version. The mechanism is proven on fixture migrations.
- **Per-binding missing-data override** is not in schema v1; the policy comes from the configuration and can be overridden per call in the API.
- **Repeater `as` alias** is accepted by the schema but unused; scopes are positional.
- **Locale output.** Arabic and Urdu formatting follows the runtime's ICU data. Node and Chromium agree today; hosts needing guaranteed output register their own formatters.
- **Digits.** `Intl` in the tested runtimes formats Arabic and Urdu numbers with Latin digits.
- **Tree hashing** is on by default and is the largest part of compile time on large documents (pure TypeScript SHA-256 for browser safety). It can be turned off.
- **Traces contain data previews** and must be treated as sensitive.
- **Arabic and Urdu PDF text layer** extraction remains the Phase 0 known limitation, to be investigated in Phase 2. Rendering, pagination and PDF are Phase 2.
- **Phase 0 spikes** in `validation/` remain as temporary reference code; the G6 engine is kept as the oracle for the differential test.

## Readiness

All fourteen milestones and all twelve acceptance criteria are met with evidence. Phase 1 awaits the project owner's acceptance. If accepted, `phase/2-renderer-pdf` advances by fast-forward from `phase/1-core`. Nothing is merged to `main`.

## CI

Linux CI run 46054978328 on `phase/1-core` (commit `d0d49c4`): policy, lint, typecheck, test, build and security all succeeded, including the Chromium browser tests, the golden snapshots and the size budget.
