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
