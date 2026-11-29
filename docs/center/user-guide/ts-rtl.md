# Right-to-left problems

## Symptom

Text or layout is not mirrored, numbers are in the wrong order or punctuation is misplaced.

## Likely causes

- The page **direction** is `ltr`.
- The text is in a section with a different direction.
- Mixed content has no clear direction.

## Diagnose

1. Check **direction** in the Page group and in sections.
2. Look at the preview of bound values.

## Solution

- Set the page **direction** to `rtl`.
- Put mixed content in a section with `direction: rtl`.
- Set the **locale** to `ar` or `ur`.

## Limitation

Fixed frames and the rulers are physical left and top in both directions.
