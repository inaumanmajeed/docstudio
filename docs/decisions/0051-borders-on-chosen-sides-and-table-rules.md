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

7. `table` gains `rules` with the lines `rows`, `columns`, `outer`, `header` and `footer`, each `{ width?, color?, style? }`. When `rules` is present the built-in cell lines are removed and only the listed lines are drawn; without `rules` the table renders as before. Lines are written as logical cell borders, so right to left mirrors them. `header` and `footer` fall back to `rows`.
8. Precedence is `rules`, then column style, then row style, then cell style. A column or cell border is written after the rule and wins on its own edge; a row border replaces the rule on that row's edge, because a row border and a cell border would otherwise be settled by the browser's width comparison. The closing line under the footer is written with `!important` because the stylesheet already removes the line under footer cells with a more specific selector, and the stylesheet cannot change without changing the HTML of every document.
9. Rules are template structure, not a style layer, so style locks do not apply to them.

## Consequences

- The designer inspector still edits the four-sided border only. Sides are authored in the JSON tab and survive inspector edits. A dedicated control is deferred with the other designer work.
- The RDT gains optional `top`, `end`, `bottom`, `start` inside a resolved border and `line` on a resolved divider. An RDT produced by an older compiler renders as before.
- The designer entry grows by about 360 bytes gzip for the sides and divider and about 420 bytes more for table rules. The second part did not fit the 121,000 byte budget retained by ADR 0049 and is covered by ADR 0052.
