# 0051 Borders on chosen sides, divider lines and table rules

## Status

Accepted by the owner for phase 7 on 2026-12-05 as the first capability under schema 1.1.0 (ADR 0050).

## Context

Documents that follow a printed form need a rule under a heading, a frame open on one side, a thick edge on the start side, dashed separators and ruled tables. `style.border` could only draw all four sides in one line, a `divider` was always solid, and a table had fixed built-in lines. Authors worked around this with stacked nodes and shapes, which breaks flow layout and right to left mirroring.

## Decision

1. `style.border` gains the optional sides `top`, `end`, `bottom` and `start`, each `{ width?, color?, style? }`. `end` and `start` are logical and rendered with `border-inline-*`, so right to left mirrors them with no template change.
2. A side inherits unset values from the border, then from the existing defaults (0.3 mm, solid, black). `style: "none"` removes a side. A border that has sides and no `width`, `color` or `style` of its own draws only the listed sides. A border with only `radius` and no sides keeps its old output.
3. Layers merge sides field by field, later layer wins. Locks accept `style.border.<side>`. Sides are not inherited by children, like the rest of `border`.
4. `divider` gains `line` (`solid`, `dashed`, `dotted`). The name is `line` because every node already has `style` for its style object.
5. Values are validated in the schema and revalidated in the renderer, which rejects a bad side with `UNSAFE_STYLE_VALUE` at `<node>/style/border/<side>` and keeps the other sides.
6. Old documents keep byte-identical HTML. The renderer emits exactly the previous declarations whenever no side and no `line` is present.

## Consequences

- The designer inspector still edits the four-sided border only. Sides are authored in the JSON tab and survive inspector edits. A dedicated control is deferred with the other designer work.
- The RDT gains optional `top`, `end`, `bottom`, `start` inside a resolved border and `line` on a resolved divider. An RDT produced by an older compiler renders as before.
- The designer entry grows by about 360 bytes gzip for this part.
