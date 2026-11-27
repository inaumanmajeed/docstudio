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
