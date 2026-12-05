# Borders, rules and divider lines

## Borders on chosen sides

A border applies to all four sides by default. Name `top`, `end`, `bottom` or `start` to draw only those sides, or to change one side of a full border. `start` and `end` follow the text direction, so a rule on the start side sits on the right of a right-to-left page.

The example draws a heading with a rule under it, a dashed divider, and a note with a thick red start edge and no top line.

```ts file=borders

```

## Table rules

A table draws only the lines you ask for. `rows` separates body rows, `columns` separates columns, `outer` frames the table, and `header` and `footer` set the line under the header and above the footer. The built-in lines of a table are removed as soon as `rules` is present.

```ts file=table-rules

```

Precedence: `rules` sit below column, row and cell styles. A border set on a column, row or cell replaces the rule on its own edges.

Rules of the model:

- A side takes any value it does not set from the border, then from the defaults (0.3 mm, solid, black).
- `style: "none"` on a side removes that side.
- Documents that declare schema 1.0.0 may use sides and table rules. Validation checks them like every other value.
