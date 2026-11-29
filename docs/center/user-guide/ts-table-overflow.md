# A table overflows or looks cramped

## Symptom

A table runs outside the page or columns are squeezed.

## Likely causes

- Fixed column widths add up to more than the page width.
- Percent widths add up to more than 100.
- A column holds long text or a long word.
- The table is in a narrow container.

## Diagnose

1. Add up the widths of the columns.
2. Select the column and read its **Width mode** and **Width value**.

## Solution

- Use `auto` for one column and fixed widths for the others.
- Keep percent widths at 100 or less in total.
- Move the table out of the narrow container.
- Hide a less important column with a visibility condition.

## Limitation

Cells wrap text and break very long words, but they never shrink below the width of the widest unbreakable item.
