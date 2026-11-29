# Table templates and size

Start a table from a ready made look and set its number of rows and columns in one step.

## Open the quick setup

:::steps

1. Insert a table and select it.
2. In the Inspector open **Quick setup**.
   :::

## Set rows and columns

1. Type a value in **Number of rows** and **Number of columns**. Rows are the fixed rows below the header, from 0 to 200. Columns go from 1 to 50.
2. Click **Apply size**.

Text you typed in existing cells is kept. New cells are empty. Cells that no longer fit are removed from the end, and a cell that spans more columns than remain is dropped. Undo restores the previous size in one step.

## Apply a template

Click a template card to apply its look.

| Template    | What it gives you                               |
| ----------- | ----------------------------------------------- |
| Blank       | Empty cells, no lines                           |
| Grid        | Lines around every cell and a gray header       |
| Striped     | Alternating row shading and a light header      |
| Dark header | Dark header row with white text and light lines |
| Accent      | Blue header row with soft lines                 |
| Minimal     | Bold header and no lines                        |
| With totals | Grid plus a total row at the bottom             |
| Data list   | Header only, with rows read from the data       |

A template sets the column styles, the header style, striped rows and, for With totals, a footer row. It never removes the text you already typed in fixed rows. The size inputs apply to the template when you changed them; otherwise a template uses at least 3 columns and a few rows.

:::note
Applying a template replaces the column styles and header style. Formatting of individual cells and rows is kept.
:::

The Data list template removes the fixed rows and binds the table to the data path `rows`. Change the path in **Properties** (the `source` setting) to use your own list.

Related: [Fixed rows and cells](article:guide-table-rows), [Format a table](article:guide-table-format).
