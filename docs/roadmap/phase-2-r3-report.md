# Phase 2, R3 report: tables

Branch `phase/2-renderer-pdf`. References: `docs/reference/render.md`.

## Result

| Criterion       | Result | Evidence                                                                                                                                              |
| --------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Table structure | Pass   | `table.test.ts`: colgroup, header group, body, footer group with spans, widths, alignment, bound isolation, escaping                                  |
| Options         | Pass   | Zebra, header repeat, row break, empty message and header-only, compiled table from the pipeline                                                      |
| Robustness      | Pass   | Over-long spans trimmed, short rows padded, hostile widths, alignment, styles and strings, tables without columns skipped, malformed rows and footers |
| Long-cell hint  | Pass   | Warning for cells over 5,000 characters with a pointer                                                                                                |
| RTL             | Pass   | Right-to-left page keeps logical padding and alignment, no physical left or right properties                                                          |
| Performance     | Pass   | 5,000 rows render in well under 1.5 s (asserted in the test)                                                                                          |

## Notes

- Footer rows use a `tbody` rather than `tfoot` because Chromium repeats `tfoot` on every page, which is wrong for totals. Print and PDF header and footer repeating is handled by page furniture in R4.
