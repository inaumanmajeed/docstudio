# Checkbox

## What it is

A checkbox shows a small square, filled with a checkmark when its value is true, empty when false. It is drawn the same way on screen, in print and in a PDF, so it never depends on a font's own checkbox glyph.

## When to use it

An abnormal-result flag, a form field, a yes or no indicator bound to data, or a fixed true or false mark on a template.

## Author it

A checkbox is authored in the JSON tab for now; there is no toolbox tool or inspector panel yet. Add a node with `"type": "checkbox"`:

```json
{ "id": "abnormal", "type": "checkbox", "checked": { "path": "lab.abnormal" } }
```

It shows in Layers as a single layer named **Checkbox**.

## Configure

| Setting   | Meaning                                                                     |
| --------- | --------------------------------------------------------------------------- |
| `checked` | A fixed `true` or `false`, or a data path, the same as a condition (`when`) |

Size comes from the element's own width and height, the same as any other element; the default is 5mm square.

## Data binding

Bind `checked` to a path, for example `lab.abnormal`. There is no missing-data diagnostic: a missing or falsy value draws an empty box, the same way a condition treats missing data as false.

## How it appears

Output is the same in Screen, Print and PDF: one small square, filled with a checkmark only when `checked` evaluates to true.

## Limits

- No radio-button node yet; a checkbox is a single true or false indicator.
- No glyph choice: one fixed checkmark style in v1.
- No toolbox tool or inspector panel yet: author and edit a checkbox in the JSON tab.

## Example workflow

Add a checkbox node in the JSON tab bound to `lab.abnormal`, put `{ "lab": { "abnormal": true } }` in the sample data, and check the preview shows a filled checkmark.
