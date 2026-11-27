# Phase 1, M14 report: packaging, budgets, documentation and hardening

Branch `phase/1-core`. Scope was M14. The Phase 1 completion report is `phase-1-report.md`.

## Result

| #   | Criterion                                           | Result       | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| --- | --------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| N1  | Size budget enforced                                | Pass         | `scripts/size-budget.json` and a new `package:check` item: core entry 106,453 bytes minified of 122,880 and 34,486 bytes gzip of 40,960 (19 of 19 checks)                                                                                                                                                                                                                                                                                        |
| N2  | Browser parity                                      | Pass         | `validation/core-browser-compile.test.ts`: four reference documents in Chromium under a strict CSP with the network blocked give trees, metadata, diagnostics and hashes equal to Node, including Arabic and Urdu output                                                                                                                                                                                                                         |
| N3  | Diagnostics catalog                                 | Pass         | `docs/reference/diagnostics.md`; `tests/diagnostic-catalog.test.ts` has a scenario for each of the 43 codes and checks the document lists exactly those codes                                                                                                                                                                                                                                                                                    |
| N4  | Hostile corpus through compile                      | Pass         | `tests/hostile-compile.test.ts`: prototype keys, 10,000-level nesting in template and data, 1.5 million character string, 1.1 million element array, 6,000 template nodes, 200 by 200 multiplying repeaters against a 50,000 node budget, 5,000-deep expression and 500 arguments, step exhaustion, hostile tokens and styles, markup in data, each within the time limit; 500 arbitrary-JSON and 500 mutated-template property runs never throw |
| N5  | API reference, testing guide, completion report, CI | Pass locally | `docs/reference/api.md`, `docs/development/testing.md`, `phase-1-report.md`; CI below                                                                                                                                                                                                                                                                                                                                                            |

## Findings and decisions

- **Playwright lives in the validation workspace.** The first draft of the browser compile test was under `tests/` and could not resolve `playwright`. It was moved to `validation/` beside the existing browser test.
- **UTF-8 in the served page.** The browser page needed an explicit charset; without it the Arabic and Urdu test strings arrived corrupted. With it the Chromium output equals Node's exactly.
- **`compile` accepts untrusted configuration.** The `config` option is now typed `unknown`, validated and narrowed with the existing guard, which matches how it is used by hosts and by the property tests.
- **Stray cache directory.** A JSON-reporter run created a top-level `.vitest` directory that the structure policy rejected; it was removed. It is not part of the repository.
- **Size budget headroom.** The budget is about 15 percent above the measured sizes. It is a tripwire for accidental growth, not a target.

No dependency, schema or architecture change.

## CI

Linux CI run 46054978328 on `phase/1-core` (commit `d0d49c4`): all jobs succeeded.
