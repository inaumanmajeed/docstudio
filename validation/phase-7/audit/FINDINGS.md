# Phase 7 audit of areas not yet examined

Run: `cd validation && npx tsx phase-7/audit/run.ts`. Real Chromium, the repository's reference documents.

## Results

| Area                                                 | Check                                                                                                     | Result |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------ |
| Pagination, tall table row                           | A row of 150 lines taller than a page keeps every line and its neighbours (4 pages)                       | PASS   |
| Pagination, fixed region near a page end             | Both frames and the text after the region survive (2 pages)                                               | PASS   |
| Right to left grid, row and fixed frame              | First grid column and first row child are at the right; a frame x counts from the left of its region      | PASS   |
| Print and PDF parity on the four reference documents | Same page count and the same non Arabic characters in certificate, flow report, invoice and RTL statement | PASS   |

Not covered by this run and still covered only by existing unit and PDF tests: image limits and missing assets (`ASSET_NOT_FOUND`, `ASSET_REJECTED`), resource limits on large inputs, mixed direction text in table cells (the renderer isolates bound values).

## Security review of the surfaces added in phase 7

| Surface                          | Input                                | Control                                                                                                                                            |
| -------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Page number text in margin boxes | Template text                        | Escaped as a CSS string (quotes, backslashes, angle brackets, ampersands, control characters, lone surrogates); structural test with hostile input |
| Font preload                     | Registered `unicodeRange` and family | The range already passes a strict pattern; the sample character is escaped as HTML text; family names pass the family pattern                      |
| `$item` and `$as.name` paths     | Template paths                       | `__proto__`, `constructor` and `prototype` are `UNSAFE_PATH` at parse; alias lookup compares strings; value lookup reads own properties only       |
| Locale                           | Template and application locale      | Pattern, then `Intl.getCanonicalLocales`; the `lang` attribute is checked against a pattern                                                        |
| Header and footer measurement    | Renderer produced markup             | Parsed into a detached shadow root in the sandboxed browser, which has `script-src 'none'` and no network                                          |
| QR encoder                       | Text, optional level and mask        | Text becomes bytes; level is a closed set; the mask is clamped to 0 to 7                                                                           |
| Style inheritance                | Already validated resolved values    | Copies twelve text properties between resolved styles; no new input                                                                                |

No finding.
