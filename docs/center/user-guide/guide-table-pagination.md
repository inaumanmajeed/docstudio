# Pagination, header repeat and large tables

## Repeat the header

In **Table options** turn on **Repeat header on each page**. In Print and PDF output the header row is repeated at the top of every page that continues the table.

## Keep rows whole

**Row breaks** set to `avoid` keeps a row on one page. With `auto` a row may split across pages.

## How pagination works

DocStudio does not paginate itself. It gives Chromium a document whose page size and margins are set, and Chromium breaks the content. The canvas shows one long page and does not draw page breaks. To see the breaks, download the PDF.

## Empty tables

See **When there are no rows** in [Create a table](article:guide-table-create).

## Large tables

- The canvas shows the first 50 rows of the sample. The output includes all rows.
- The engine accepts up to 100,000 rows in a table or repeater by default. More rows raise an error.
- Very large documents take longer to render. PDF generation has a time limit of 60 seconds by default.

## Zebra stripes

**Striped rows** shades every other row, which helps reading long tables.

## Limits

- A table cannot span two columns on a page.
- Orphan and widow control beyond `avoid` is not available.

Troubleshooting: [Pagination problems](article:ts-pagination), [A table overflows](article:ts-table-overflow).
