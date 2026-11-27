# Phase 2, R7 report: PDF tests and reference documents

Branch `phase/2-renderer-pdf`. References: `tests/pdf/pdf.test.ts`, `docs/development/testing.md`.

## Result

| Criterion                   | Result | Evidence                                                                                                                                                                                                             |
| --------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reference documents to PDF  | Pass   | Invoice and certificate on one page, flow report on two, RTL statement on one; A4 portrait and landscape sizes within 0.5 pt; text order verified across pages; every font a subset and Noto Sans and Naskh embedded |
| 500 row pagination          | Pass   | More than eight pages, `Report header`, the column header and `Page p of N` on every page, 500 distinct rows each exactly once, footer total on the last page                                                        |
| 5,000 rows                  | Pass   | 152 pages in about 2.6 s (budget 90 s), footer total on the last page                                                                                                                                                |
| Print target                | Pass   | Chromium prints the in-flow header and footer on every page, and `@page` margin boxes number every page                                                                                                              |
| Right to left               | Pass   | RTL report with header, footer and numbered pages; header at the inline start (right) side; mirrored table columns; Arabic font embedded; Latin tokens intact in the text layer                                      |
| Parity                      | Pass   | PDF text positions equal DOM layout positions plus the page margin within one point for two blocks                                                                                                                   |
| Determinism                 | Pass   | Two renders rasterize within 0.1 percent of pixels using one rasterizer                                                                                                                                              |
| Service with a real browser | Pass   | Four concurrent jobs, 504 on timeout, relaunch                                                                                                                                                                       |
| Hostile input               | Pass   | Markup in data is printed as text, no script runs                                                                                                                                                                    |

## Notes

- Raster baselines are not committed: Phase 0 showed cross-platform rasterizer differences, so regression uses same-rasterizer determinism plus geometry checks rather than stored images.
- The parity tests found that a DOM measurement in an emulated print page has no page margin (margins belong to `@page`), so parity is checked as an offset equal to the margin, not an absolute position.
- Two first-draft expectations were wrong (the flow report needs two pages; text order must be checked across pages). The tests were corrected, not the renderer.
- pdf.js and the Noto fonts come from root dev dependencies; the inspection helpers are reused from the Phase 0 validation library until Phase 6 decides where they live.
