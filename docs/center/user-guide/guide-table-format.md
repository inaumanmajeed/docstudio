# Format a table

Formatting can target the whole table, the header, one column, a row or a single cell. The most specific setting wins.

## Where to format

| Target            | Where                                                     | Settings                                                            |
| ----------------- | --------------------------------------------------------- | ------------------------------------------------------------------- |
| Header row        | **Header row** section                                    | Bold, italic, text color, background, font size, alignment and more |
| One column header | **More options** on the column, then its header row group | The same settings for one header cell                               |
| A whole column    | **More options** on the column, then style properties     | Applies to header and body cells of the column                      |
| A row             | **Format row** on a fixed row                             | Background, bold, color and more for the whole row                  |
| One cell          | **Format** under a cell                                   | Bold, italic, color, background, size, alignment and span           |
| Footer rows       | Footer row cells                                          | Alignment and, for fixed rows, the same formatting                  |

## Quick settings

Every formatting panel shows the same quick settings: **Bold**, **Italic**, **Text color**, **Background**, **Font size** and **Alignment**. Colors are written as `#rrggbb`. Open **All style properties** for the rest, such as padding and borders. **Clear formatting** removes all formatting of that target.

## Examples

- Make a header dark: in **Header row** set Background to `#1d2939` and Text color to `#ffffff`, and check Bold.
- Highlight a total: open **Format row** on the last row and set Background to `#f2f4f7`.
- Right align a price column: set Alignment of the column to `end`.

## Order of settings

For a body cell: table style, column style, row style, then the cell style. For a header cell: table style, column style, header row style, then the column header style. Text settings of the table, such as font size and text color, reach every cell this way. Background, padding and borders of the table apply to the table itself only.

## Print and PDF

Cell and row formatting render the same in the preview, print and PDF. Backgrounds print in the PDF. Browser printing may drop backgrounds unless the user enables background graphics.

Related: [Table templates and size](article:guide-table-templates), [Fixed rows and cells](article:guide-table-rows).

## Table lines

By default a table draws a light line under every row and a heavier line under the header. To choose the lines yourself, set **Rules** in the **Table** section as JSON, for example `{ "rows": { "width": 0.2, "color": "#d9e2ec" }, "outer": { "width": 0.5 } }`. The lines are `rows`, `columns`, `outer`, `header` and `footer`, each with `width` (mm), `color` and `style` (`solid`, `dashed`, `dotted` or `none`). With **Rules** set, only the lines you list are drawn. A border you set on a column, row or cell replaces the rule on its own edges.
