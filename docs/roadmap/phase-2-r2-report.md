# Phase 2, R2 report: node rendering

Branch `phase/2-renderer-pdf`. References: `docs/reference/render.md`.

## Result

| Criterion                      | Result | Evidence                                                                                                                                                                                                                                                                                                  |
| ------------------------------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text and runs                  | Pass   | `nodes.test.ts`: bound isolation, escaping, line breaks, hostile ids and names, class sharing, rejected style reporting                                                                                                                                                                                   |
| Containers                     | Pass   | Stack, row, grid with mixed tracks, section; frames only on direct children of fixed; sizes and breaks validated; malformed and unknown nodes skipped with pointers; depth limit                                                                                                                          |
| Dividers, shapes, page numbers | Pass   | Validated colors and lengths, defaults, escaping                                                                                                                                                                                                                                                          |
| Images and assets              | Pass   | Data URI embedding, missing, mismatched, oversized, traversal, scheme and credential cases, remote allowlist, throwing and hostile resolvers, signatures for five types, base64 against RFC 4648 vectors                                                                                                  |
| QR codes                       | Pass   | Round trip through an independent reader (unmasking, de-interleaving, Reed-Solomon check, data parse) for seven inputs including Arabic, Japanese and 213 bytes; finder, timing, format (both copies, BCH check) and version information checked from the matrix; Reed-Solomon against a published vector |
| Barcodes                       | Pass   | Code 128 pattern table (106 distinct patterns, widths sum to 11), checksum, start and stop; Code 39 table (44 distinct, three wide elements each); EAN-13 checksum and 95 modules; invalid values warn                                                                                                    |
| Determinism                    | Pass   | 100 renders identical                                                                                                                                                                                                                                                                                     |

## Notes

- No QR or barcode dependency was added; the encoders are about 400 lines. A QR reader is not available in the test environment, so correctness rests on the independent structural checks above; real-scanner verification is listed for R7 if a decoder can be added as a dev dependency.
- New diagnostic codes `UNSAFE_STYLE_VALUE`, `ASSET_NOT_FOUND` and `ASSET_REJECTED` are in the catalog test and documentation.
- Tables are intentionally empty until R3.
