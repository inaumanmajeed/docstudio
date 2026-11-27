# Phase 2, R1 report: render foundations

Branch `phase/2-renderer-pdf`. References: ADR 0018, `docs/reference/render.md`.

## Result

| Criterion        | Result       | Evidence                                                                                                                                    |
| ---------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Escaping         | Pass         | `render.test.ts`: markup characters, control characters, newlines, six hostile payloads                                                     |
| Value validators | Pass         | Colors (11 rejected forms including `url(`, `expression(` and injected braces), font families, bounded finite lengths, size and track forms |
| Style serializer | Pass         | Every supported property with units and logical sides; hostile and malformed values dropped and reported; prototype keys ignored            |
| Class registry   | Pass         | Deduplication and stable names; no inline styles                                                                                            |
| Skeleton         | Pass         | Escaped title, validated language, direction from the page, three targets, 100 renders byte-identical                                       |
| RDT guard        | Pass         | Seven malformed inputs give `INVALID_RDT` and an empty body                                                                                 |
| Governance       | Pass locally | ADR 0018, reference, `INVALID_RDT` added to the diagnostics catalog test and document                                                       |

## Notes

- The control character filter is a loop rather than a regular expression because the linter forbids control characters in patterns.
- `render` accepts `unknown` so hosts can pass stored JSON; the guard narrows it.
