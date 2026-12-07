# 0057 Reusable info-block layouts

## Status

Accepted by the owner for phase 7 on 2026-12-07 as capability 5 under schema 1.1.0 (ADR 0050).

## Context

A document commonly needs to show a fixed set of label and value pairs together (patient name and MRN on a report, invoice number and date on an invoice, recipient and issue date on a certificate). Today this is built from `grid` with one column pair per field, each cell a `stack` of two `text` nodes, repeated by hand for every field and every template that needs it: the label and value style objects get repeated or forgotten, and spanning a field over more than one column needs the author to compute `grid` track math by hand. Full design and rationale: `docs/roadmap/phase-7-info-block-design.md`.

## Decision

1. A new node type, `fieldList`, the 17th entry in `NODE_TYPES`, and a non-node sub-schema, `fieldListItem`, in the same relationship `table` has to `tableColumn`.
2. `fieldList` properties: `items` (array of `fieldListItem`, required, 1 to 100, a fixed template-authored list, not data-driven), `columns` (integer, 1 to 12, default 2), `gap` (number in millimetres, default 4), `layout` (`stacked` or `inline`, default `stacked`), `labelStyle` and `valueStyle` (style objects applied to every item's label and value respectively).
3. `fieldListItem` properties: `id` (required, unique within the node), `label` (array of expressions, the same shape as `text.content`), `value` (one expression, the same shape as `qr.value`), `span` (integer, 1 to `columns`, default 1).
4. `label` compiles and binds exactly like `text.content`; `value` compiles and binds exactly like `qr.value`. No new binding scope and no new expression function.
5. Rendering is identical across `screen`, `print` and `pdf`: ordinary flow content, a CSS grid with logical properties so right-to-left pages mirror the field order automatically, the same guarantee `table` and `grid` already give (ADR 0004). No per-target branching and no PDF overlay involvement.
6. Reuse is through the existing composite system (`docs/reference/composites.md`); this ADR adds no new reuse mechanism.
7. `items` stays a fixed, template-authored list for v1. A variable-length, data-driven field list remains a `repeater` of `text` pairs and is not addressed here.
8. The designer authors `fieldList` through the JSON tab only for v1, matching the page-regions precedent (ADR 0053 item 11). No toolbox tool or inspector panel ships in this slice.
9. Bundle impact: implement schema, compile and the render case, then measure the real minified and gzip cost against the headroom left by ADR 0056 (433 bytes minified / 78 bytes gzip for render; 1,455 / 668 for designer) and report it before any further work. No render or designer budget increase is requested or assumed in advance.

## Consequences

- Schema 1.0.0 documents and 1.1.0 documents without `fieldList` nodes are unaffected; an engine without this feature reads a document using it as a newer minor version and rejects the unknown node type.
- No new diagnostic codes are expected; missing data inside a `fieldList` item uses the existing missing-data policy diagnostics the same way `text` and `qr`/`barcode` already do.
- If the measured render cost exceeds the 433 byte minified headroom, as expected, work stops and the real number is reported with options, rather than this ADR pre-authorizing a budget increase.
