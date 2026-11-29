# Pagination problems

## Symptom

A table row splits across pages, the header does not repeat or a page is blank.

## Likely causes

- **Row breaks** is `auto`, which allows a row to split.
- **Repeat header on each page** is off.
- A fixed region taller than the page area cannot be split.
- A page break is set before or after an element.

## Diagnose

1. Download the PDF: the canvas does not show page breaks.
2. Check the table options and the `break` settings in the JSON tab.

## Solution

- Set **Row breaks** to `avoid`.
- Turn on **Repeat header on each page**.
- Reduce the height of the fixed region or the margins.
- Remove unneeded `break` settings.

## Limitation

Pagination is done by Chromium, not by DocStudio.
