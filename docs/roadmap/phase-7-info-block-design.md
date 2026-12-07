# Phase 7 design: reusable info-block layouts

Status: proposal for owner approval. Nothing in this document is implemented.

Covers capability 5 of the approved order: reusable info-block layouts.

## Goal

A domain neutral way to lay out a fixed set of label and value pairs (patient name and MRN on a report, invoice number and date on an invoice, recipient and issue date on a certificate) as one grid, with consistent label and value styling, instead of hand-building a `grid` of nested `stack` and `text` nodes every time. The result is authored once and reused through the existing composite system (`docs/reference/composites.md`), not a new reuse mechanism.

## Why the existing primitives are not enough

Today this pattern is built from `grid` with one column pair per field, each cell a `stack` of two `text` nodes (label, value), repeated by hand for every field and every template that needs it. It works, but:

- Every template repeats the same label and value style objects, or the author forgets to and the fields look inconsistent.
- There is no single place that says "this group of fields is an info block", so the designer Layers panel and any future per-field tooling see only anonymous `grid`/`stack`/`text` nodes.
- Column spanning a field over more than one column (a long address next to short fields) needs the author to compute `grid` track math by hand.

A single node that takes a label and a value per field and lays them out removes the repetition and gives the engine one place to apply consistent styling, RTL mirroring and missing-data handling, the same role `table` plays for tabular data.

## Schema (1.1.0, additive)

One new node type, `fieldList`, and one new non-node sub-schema, `fieldListItem`, the same relationship `table` has to `tableColumn`.

```json
{
  "id": "patientInfo",
  "type": "fieldList",
  "columns": 2,
  "gap": 4,
  "layout": "stacked",
  "labelStyle": { "fontWeight": 600, "color": "#6b7280" },
  "valueStyle": { "fontSize": 11 },
  "items": [
    { "id": "name", "label": "Patient", "value": { "path": "patient.name" } },
    { "id": "mrn", "label": "MRN", "value": { "path": "patient.mrn" } },
    { "id": "dob", "label": "Date of birth", "value": { "path": "patient.dob" }, "span": 2 }
  ]
}
```

| Property     | Type                                         | Notes                                                                                |
| ------------ | -------------------------------------------- | ------------------------------------------------------------------------------------ |
| `items`      | array of `fieldListItem`, required, 1 to 100 | The fields, in order. Authored at template time, like `table.columns`                |
| `columns`    | integer, 1 to 12, default 2                  | Equal-width columns; a field spans one or more of them                               |
| `gap`        | number in mm, default 4                      | Space between fields, both directions                                                |
| `layout`     | `stacked` or `inline`, default `stacked`     | `stacked`: label above value. `inline`: label and value on one line (`Label: Value`) |
| `labelStyle` | style object                                 | Applied to every item's label                                                        |
| `valueStyle` | style object                                 | Applied to every item's value                                                        |

`fieldListItem`: `{ id, label, value, span? }`.

| Property | Type                                     | Notes                                                                                                                  |
| -------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `id`     | string, required, unique within the node | Same identifier pattern as node ids; duplicates are a semantic error                                                   |
| `label`  | array of expressions, required           | Same shape as `text.content`, so a label can be literal or bound (for example a translated field name)                 |
| `value`  | expression, required                     | Same shape as `qr.value`/`barcode.value`: one expression, evaluated like a text run, including the missing-data policy |
| `span`   | integer, 1 to `columns`, default 1       | How many columns this field occupies                                                                                   |

Items count toward the existing node and template size limits, the same way table rows and columns do. `fieldList` joins `NODE_TYPES` (17th entry); `fieldListItem` is not a node, so it does not grow that union and is not itself a drop target in the designer, matching how `tableColumn` and `tableCell` already work.

## Compile and RDT

Each item's `label` compiles and binds exactly like `text.content` (literal runs plus bound runs, missing-data policy applied per run); `value` compiles and binds exactly like `qr.value` (one expression, resolved to a string, missing-data policy applied once). The RDT gains `RdtFieldListItem { id, label: RdtTextRun[], value: string }` and a `fieldList` RDT node kind carrying `columns`, `gap`, `layout`, `labelStyle`, `valueStyle` and the resolved items. No new binding scope, no new expression function: this reuses the two evaluation paths that `text` and `qr`/`barcode` already have.

## Rendering

Unlike page regions, this is ordinary flow content: identical output rules for `screen`, `print` and `pdf`, no per-target branching and no PDF overlay involvement.

`fieldList` renders as a CSS grid (`grid-template-columns: repeat(columns, 1fr)`, like the existing `grid` node) with one `<div class="ds-fieldlist-item">` per field, `grid-column: span <span>`. `stacked` lays the label above the value in a column; `inline` lays them in a row with the label first, so a reader's natural reading order gives label then value in both directions once logical properties are applied. The label is wrapped as a `<div class="ds-fieldlist-label">`, literal text escaped, bound runs in `<bdi>` exactly as `text` does today; the value is a single `<div class="ds-fieldlist-value">`, also `<bdi>`-wrapped when bound. All sizing and spacing use logical properties, so right-to-left pages mirror the field order and the label/value relationship automatically, the same guarantee `table` and `grid` already give (ADR 0004); a dedicated RTL test pins it.

## Reuse

No new reuse mechanism. An info block is authored once as a `fieldList` inside a reusable component (`docs/reference/composites.md`), with the field list of a particular document type fixed in the component and the values passed through `props`, or with `value` expressions reading from the host's binding scope directly like any other reusable component today. "Reusable" in the capability name describes the intended usage pattern, not new schema.

## Limitations and trade-offs for v1

- `items` is a fixed, template-authored list, not a data-driven array. A variable-length list of fields from data is a `repeater` of `text` pairs today and stays that way; `fieldList` is for a known, fixed set of fields, the common case for this pattern. Revisit only if a workload needs a dynamic field count.
- `span` only controls columns; there is no row spanning. Not needed for the label/value pattern this targets.
- No per-item style override in v1, only the block-level `labelStyle`/`valueStyle`. An item that truly needs a different look is better served by a plain `grid` cell for that one field; revisit if this turns out to be common.
- The designer authors `fieldList` through JSON for v1, matching the page-regions precedent. Layers lists it as a single node (its items are not sub-layers). A dedicated inspector and a toolbox tool are a later decision, partly because of the budget risk below.

## Bundle impact risk (read before approving)

This is the one point that needs attention before work starts, not after. The most recent package check (commit `4c1bab0`) measured:

| Entry    | Minified headroom | Gzip headroom |
| -------- | ----------------- | ------------- |
| render   | 433 bytes         | 78 bytes      |
| designer | 1,455 bytes       | 668 bytes     |

A new node type touches `core` (schema, types, compile, binding: roughly 150 to 300 bytes, core has real headroom at about 8,163 minified / 3,902 gzip) and `render` (a new case in `nodes.ts` plus two or three CSS class names: a rough estimate, by analogy with the smaller existing node renderers, of 250 to 500 bytes minified). Render's remaining headroom (433 bytes) is almost certainly not enough on its own; `designer` imports `render`, so the same growth lands there too, on top of whatever the designer-only parts (toolbox entry, inspector, default factory, if any ship in v1) add.

Proposed handling, consistent with how the page-regions render slice was handled: implement schema, compile and the render case first, in one commit, behind nothing (there is no conditional path to gate here, unlike the PDF overlay), then measure the actual bundle cost immediately and report it before writing a single further line. If it exceeds the 433/78 byte render headroom, as expected, stop and report the real number with options (a further budget ADR, or finding more bytes to move or shrink first, as `phase-7-renderer-splitting-investigation.md` did), rather than assuming a budget increase will be approved.

## Test matrix

| Area             | Cases                                                                                                                                                                                    |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema           | `columns` 1 to 12 and out of range, `span` within and beyond `columns`, duplicate item ids, 1 and 100 items, more than 100 rejected, 1.0.0 declared documents reject the node as unknown |
| Compile          | Bound and literal labels, bound values, missing-data policy per field, RDT shape, deterministic hashes                                                                                   |
| Render           | `stacked` and `inline`, `span` across columns, `labelStyle`/`valueStyle` applied and inherited correctly, screen, print and pdf targets produce the same structure                       |
| Right to left    | Field order and label/value order mirror in an `rtl` document                                                                                                                            |
| Demonstration    | At least two unrelated document types use it (phase-7-plan.md's own rule): one non-medical (for example an invoice number/date/customer block) alongside the EMR demographics reference  |
| Regression guard | The four reference documents are unaffected; existing node rendering and golden tests pass unchanged                                                                                     |

## Decisions for the owner

1. Approve the node name `fieldList` and its schema (`items`, `columns`, `gap`, `layout`, `labelStyle`, `valueStyle`; `fieldListItem` with `id`, `label`, `value`, `span`), or propose a different name or shape.
2. Approve that `items` is a fixed, template-authored list for v1, not data-driven.
3. Approve JSON-only authoring for v1 (no toolbox tool or inspector yet), consistent with how page regions shipped.
4. Accept the bundle-impact handling above: implement and measure before deciding whether a render/designer budget ADR is needed, rather than requesting one in advance of a real number.
