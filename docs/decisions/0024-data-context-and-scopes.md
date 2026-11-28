# 0024: Data context and scopes

Status: accepted for Phase 4.

## Context

The designer needs the shape and an example of the data a template is bound to, to suggest paths, warn about unknown ones and preview expressions. Data is arbitrary JSON and needs no schema (ADR 0009, ADR 0017). Binding scopes are positional: a repeater or table row becomes the current item, `$parent` climbs outward, `$rows` and `$index` exist inside collections (`docs/reference/binding.md`).

## Decision

- Sample data is not part of the template. The host supplies it and receives edits through a callback; the designer keeps a local copy when uncontrolled.
- The data schema is optional. A host schema wins; otherwise the schema is inferred from the sample with `inferDataSchema` and marked as inferred. A schema only adds warnings and never changes output.
- `createDataContext` validates the sample with `checkJsonData` and the editor limits. A sample that is not JSON or exceeds a limit is replaced by an empty object and reported.
- `scopeFor(context, index, nodeId, site)` returns the schema scope and the data scope of a node. It enters a repeater only for nodes in its `children` list, never its `empty` list, and enters a table only for the `row` site (cell expressions) or the `rows` site (visibility and footers). The data scope uses the first row of each collection and is absent when a collection has no rows.
- The schema scope follows the model of `checkBindings` exactly, proven by a differential test that compares the paths flagged by both for nested repeaters, `$root`, `$parent` chains and tables.
- Path suggestions come from `listBindingPaths` for the current schema, plus `$root` and `$parent` variants and `$index`, `$count` and `$rows` where they exist, capped at 500.

## Consequences

- The designer can preview without a schema and warn without sample data, and neither changes the compiled tree.
- A collection whose first row is unrepresentative gives a preview of that row only; the canvas shows more rows (ADR 0026).
- Sample data stays out of exported templates and is the host's to store.
