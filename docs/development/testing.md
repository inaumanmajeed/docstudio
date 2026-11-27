# Testing

| Layer         | Approach                                                                                                        |
| ------------- | --------------------------------------------------------------------------------------------------------------- |
| Pure logic    | Vitest unit tests, plus `fast-check` property tests for evaluators and parsers                                  |
| Compilation   | Golden tests: template and data to RDT snapshot                                                                 |
| Rendering     | HTML snapshot tests; PDF tests in pinned Chromium with bundled fonts                                            |
| PDF output    | Page count, extracted text order, font embedding, raster comparison with a recorded tolerance                   |
| Right to left | Required case for every text, alignment or table feature                                                        |
| Security      | One test per defence: markup injection, hostile style values, prototype keys, oversized and deeply nested input |
| Packaging     | `pnpm run package:check`: consumer install, entry resolution, types, bundle contents                            |
| Designer      | Browser interaction tests (later phases)                                                                        |

Run everything with `pnpm run test`. Rendering tests need Chromium (`playwright install chromium`).

Rules: no skipped tests without a documented reason; no weakened assertions; deterministic fonts, clock and seeds.

## Golden documents

`tests/golden` holds four reference documents (`invoice`, `flow-report`, `certificate`, `rtl-statement`), each as `<name>.template.json`, `<name>.data.json` and a reviewed `<name>.golden.json` containing the compiled tree, metadata and diagnostics. `flow-report-500.golden.json` records the 500 row variant as statistics, the tree hash, the first and last rows and the footer. The test is `tests/golden.test.ts`.

A missing golden file fails the test. Goldens are written only by an explicit command:

```bash
UPDATE_GOLDEN=1 pnpm exec vitest run tests/golden.test.ts
```

Review every changed golden file in the diff before committing, and state in the commit message why the output changed. Never update a golden to make a failing run green without understanding the difference. A change in a hash alone means some part of the output changed.

Expected values that do not come from the snapshot (invoice totals, the 500 row footer total, ids, directions) are asserted in code from an independent calculation, so a wrong snapshot cannot pass silently.

## Hardening tests

- `tests/diagnostic-catalog.test.ts` produces every diagnostic code from a real scenario through the public API and checks that `docs/reference/diagnostics.md` lists each one. Adding a code without a scenario or a documentation row fails the test.
- `tests/hostile-compile.test.ts` runs a hostile corpus through `compile` (prototype keys, 10,000-level nesting, oversized strings and arrays, multiplying repeaters, expression bombs, step exhaustion, hostile styles, markup in data) with time limits, and property tests with arbitrary JSON as template, data and configuration and with mutated valid templates.
- `validation/core-browser.test.ts` and `validation/core-browser-compile.test.ts` run the core bundle in Chromium under a strict content security policy with the network blocked and require results identical to Node (these live in the validation workspace because Playwright is installed there).
- `scripts/package-check.ts` enforces the core entry size budget from `scripts/size-budget.json`. Raise the budget only with a written reason in the commit that grows the bundle.
