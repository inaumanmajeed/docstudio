# Field list

## What it is

A field list lays out a fixed set of label and value pairs as a grid: a patient name and MRN, an invoice number and date, a recipient and an issue date, anything a document shows together as a small block of facts.

## When to use it

A known, fixed set of fields that always appears together. A variable-length list of fields from data is a repeater of text pairs instead; a field list is for fields the template author chooses, not ones the data decides the number of.

## Author it

A field list is authored in the JSON tab for now; there is no toolbox tool or inspector panel yet. Add a node with `"type": "fieldList"`:

```json
{
  "id": "summary",
  "type": "fieldList",
  "columns": 2,
  "gap": 4,
  "layout": "stacked",
  "items": [
    { "id": "number", "label": ["Order number"], "value": { "path": "order.number" } },
    { "id": "date", "label": ["Order date"], "value": { "path": "order.date" } },
    { "id": "total", "label": ["Total"], "value": { "path": "order.total" }, "span": 2 }
  ]
}
```

It shows in Layers as a single layer named **Field list**; its fields are not sub-layers.

## Configure

| Setting      | Meaning                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------- |
| `items`      | The fields, in order: 1 to 100, each `{ id, label, value, span? }`                          |
| `columns`    | Number of equal-width columns a field can span across. Default 2                            |
| `gap`        | Space between fields, in millimetres. Default 4                                             |
| `layout`     | `stacked` puts the label above the value; `inline` puts them on one line. Default `stacked` |
| `labelStyle` | Style applied to every field's label                                                        |
| `valueStyle` | Style applied to every field's value                                                        |

Each item in `items`:

| Setting | Meaning                                                                                        |
| ------- | ---------------------------------------------------------------------------------------------- |
| `id`    | Unique within the field list                                                                   |
| `label` | Fixed text, or an array mixing fixed text and data paths, the same as a text element's content |
| `value` | A fixed value or a data path, the same as a barcode or QR value                                |
| `span`  | How many columns this field occupies. Default 1, clamped to `columns`                          |

## Data binding

Bind a field's `value` to a path, for example `order.total`, the same way any other element binds data. A missing value follows the page's missing data policy, the same as text. See [Missing, null and wrong-type data](article:guide-missing-data).

## How it appears

Output is the same in Screen, Print and PDF: a grid with the declared columns and gap, each field spanning the columns it declares.

## Limits

- `items` is a fixed list chosen when the template is written, not a data-driven collection; it does not read a `source` the way a table or repeater does.
- There is no per-field style override yet, only the field list's own `labelStyle` and `valueStyle` for every field. A field that needs a different look is better served by a plain grid cell for that one field.
- No toolbox tool or inspector panel yet: author and edit a field list in the JSON tab.

## Example workflow

Add a field list node in the JSON tab with two fields bound to `order.number` and `order.total`, put `{ "order": { "number": "PO-1042", "total": 1234.5 } }` in the sample data, and check the preview shows both values in the grid.
