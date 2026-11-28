# Phase 4, E6 report: table designer

Branch `phase/4-data-and-tables`. References: ADR 0026.

## Result

| Criterion                                                                                  | Result | Evidence                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------ | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Columns can be added, removed, duplicated and reordered                                    | Pass   | `table.browser.test.ts`: add, duplicate, move and remove change the template and the rendered headers; each is one undo step and four undos restore the exact original document; the last column cannot be removed                     |
| Header, width, alignment, visibility, cell content and footer aggregates are editable      | Pass   | Header, width mode and value, alignment, cell content through the expression editor in the row scope, a visibility condition that hides a column on the canvas, and a footer row with a `sum` of a column that previews 35 and renders |
| A column can be selected on the canvas and the overlay matches the header cell within 1 px | Pass   | Clicking a header or a body cell selects the column and the overlay rectangle equals the header cell on left, top, width and height within one pixel; selecting from the panel and clearing with another selection also work           |
| Column mapping is correct with hidden columns                                              | Pass   | With the first column hidden, clicking the second rendered header selects the third template column; position mapping uses the visibility evaluated by the core binder (ADR 0026)                                                      |
| Resulting templates pass `validateTemplate`                                                | Pass   | `table-edit.test.ts`: 40 seeded runs of 25 random column and footer operations all validate with unique column ids; footers are trimmed when a column is removed and a span wider than the table is refused                            |
| Every table edit is one undo step                                                          | Pass   | Removing a column and trimming the footer is one batch command and one undo                                                                                                                                                            |
| A 5,000 row source does not freeze the page                                                | Pass   | The designer opens in under 20 s, the canvas renders 50 of 5,000 rows with the visible note, ten edits each finish within 1.5 s and the aggregate preview over all rows gives 12,497,500                                               |
| Table options                                                                              | Pass   | Header repeat, striping, row breaks and the empty state (message shown on the canvas when the sample has no rows) are set through controls                                                                                             |

## Defects found and fixed

- Footer rows must not span more columns than the table has (`INVALID_TABLE`). The property test found a sequence that broke it; the operations now take the column count, refuse a cell that would not fit and trim the footer when columns are removed.
- Conditional style rules and column styles now share one style property control.

## Notes

- Column and footer edits are pure operations applied through the `set` command; no command kind was added (ADR 0026).
- Footer cells select the table; only header and body cells select a column, because footer cells carry spans.
- The vitest options signature differs in the installed version (options second); the test uses it accordingly.
