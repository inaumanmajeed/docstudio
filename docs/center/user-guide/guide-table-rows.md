# Fixed rows and cells

Fixed rows are rows you type in. They do not need data. Use them for forms, schedules, small price lists and labels.

## Add rows

:::steps

1. Select the table and open **Body rows** in the Inspector.
2. Click **Add row**, or use **Insert row below** on a row.
3. Type text in the cells. Each cell has the column header above it.
   :::

## Row tools

| Button             | Effect                            |
| ------------------ | --------------------------------- |
| Move up, Move down | Reorder the row                   |
| Insert row below   | Add an empty row after this one   |
| Duplicate          | Copy the row, with its formatting |
| Format row         | Open the row formatting           |
| Remove             | Delete the row                    |

## Cell content

Open **Format** under a cell. In the cell panel choose **Cell**:

- **Text** is plain text.
- **Calculation** is an expression, for example a value from the data or a sum of the rows. See [Expressions](article:guide-expressions).

## Span columns

Set **Columns spanned** in the cell panel to make a cell cover several columns. The cells that no longer fit are removed so the row never has more columns than the table. Set it back to 1 to get empty cells again.

## Mix fixed rows and data rows

If the table also has a data source, the fixed rows come first and the data rows follow. The empty state of the table only applies when there are no fixed rows and no data rows.

## Limits

- The panel lists the first 40 fixed rows. Use **Show more rows** to list 40 more at a time. The table itself always holds all rows.
- At most 200 rows are created by the quick setup and the Add row button. The template accepts up to 1000.
- A cell holds up to 1024 characters.
- Empty fixed cells keep their row height.

Related: [Table templates and size](article:guide-table-templates), [Format a table](article:guide-table-format), [Footer rows](article:guide-table-footer).
