# 0046 Text style inheritance in the compiler

## Status

Accepted for phase 7. Amends the text inheritance consequence of ADR 0010.

## Context

ADR 0010 left text inheritance to CSS and the section scope, on the assumption that the renderer would let CSS inheritance work. It does not: every resolved node carries a complete set of text declarations, so a node never inherits from its container. A `stack` with `fontSize: 7` and a `color` leaves its text children at the document default, and the style of a `table` never reaches its cells, which are resolved from the page level style only. Authors see no effect and no diagnostic. A measured reference document (`validation/phase-7/s3-emr-document`) hit this in the medication table, where narrow columns broke words.

## Decision

The compiler cascades the text properties that CSS inherits (`fontSize`, `fontWeight`, `fontStyle`, `fontFamily`, `color`, `textAlign`, `lineHeight`, `letterSpacing`, `direction`, `whiteSpace`, `overflowWrap`, `textDecoration`) from each container to its descendants. A child resolves in this order: the document or section style, the inherited values of its parent, then its own named, inline and conditional styles. Box properties (`background`, `padding`, `margin`, `border`, `opacity`) never cascade.

- Containers are `stack`, `row`, `grid`, `fixed`, `section`, `table` and `component`. A table passes its text properties to header cells, column cells and fixed cells; a column or cell style overrides them.
- A `section` keeps its own precedence: its `config.style` and `config.direction` win over values inherited from outside, and the other outer values continue to apply.
- Slot content inherits from the place where the slot is rendered, not from the component body that declares it.
- The resolver gets an optional fourth argument, `inherited`, and keeps one cache per distinct inherited object, so shared resolutions are reused and large repeaters stay cheap. `enterSection` additionally returns the resolved `layer` of the section configuration so the compiler can apply that precedence.

## Consequences

- No schema change, so no version bump. The resolved tree changes for templates whose container carries text properties: their descendants now take them. No fixture or golden in the repository changed.
- `StyleResolver.resolve` and `SectionEntry` gain optional members, an additive change to the public API recorded in the generated reference.
- The renderer is unchanged: because each node already carries its full resolved style, preview and output stay identical.
