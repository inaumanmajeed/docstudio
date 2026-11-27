# Phase 0 validation plan

Phase 0 validates the riskiest assumptions with small isolated spikes in `validation/`. Spike code is temporary and is not part of the published package.

Result vocabulary: PASS, PASS WITH LIMITATIONS, FAIL, BLOCKED. A result requires an artifact.

| Gate | Question                                                                                                                           | Evidence                                 |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| G1   | Does Chromium paginate a 500 row table with repeated headers, long rows, keep-together blocks, headers, footers and `Page X of Y`? | PDF, page assertions, timing             |
| G2   | Do Arabic, Urdu and mixed text shape, order, wrap and embed correctly? Is Nastaliq usable?                                         | PDFs, rasters, extracted text, font list |
| G3   | Which header and footer strategy is correct and consistent?                                                                        | PDFs for each strategy, comparison       |
| G4   | Is preview output close enough to PDF output?                                                                                      | Raster comparison and tolerance          |
| G5   | Is fixed layout within 0.5 mm, including rotation, z-order and mirroring?                                                          | Measurements from the PDF                |
| G6   | Does the expression AST cover invoice calculations safely?                                                                         | Unit and property tests, security cases  |
| G7   | Are all dependencies permissively licensed and maintained?                                                                         | Audit report                             |
| G8   | Should the designer be built or adopted?                                                                                           | Time-boxed matrix and decision record    |

Packaging check: the single-package layout, subpath exports and consumer behaviour are verified by `pnpm run package:check` and recorded in the report.

Procedure per gate: objective, procedure, expected result, actual result, evidence, findings, decision, risks, next action. A failed gate gets one bounded fix attempt, then a decision.

Exit: every gate has a recorded result, ADRs exist for architecture-affecting decisions, and the report states GO, CONDITIONAL GO or NO GO for Phase 1.
