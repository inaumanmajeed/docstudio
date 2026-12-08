# 0062 Styled text runs and checkbox glyph

## Status

Accepted by the owner for phase 7 on 2026-12-08, parts A and B of capability 7, under schema 1.1.0 (ADR 0050). Part C of capability 7 (watermark) is not covered here; its repeat mechanism is pending a spike and its own decision. Full design and rationale: `docs/roadmap/phase-7-report-blocks-design.md`.

## Decision

### A. Styled text runs

1. A `text.content` item becomes `Expr | { text: Expr; style?: Style }`. A bare item behaves exactly as today. A wrapped item carries an optional `style` (the same `Style` object every node already accepts) applied only to that run. Structurally unambiguous from `PathExpr`/`CallExpr`, which are closed schemas with no `text` property.
2. A wrapped item's `style` resolves through the same style resolver `table` cell styles already use (`ctx.resolver.resolve`, `src/core/compile/table.ts`), producing a `ResolvedStyle` stored on the RDT run (`RdtRun.style?`). Rendering wraps a styled run in a scoped class via the same `classAttr`/style-CSS pipeline every node's style already goes through; a bound and styled run nests `<bdi>` inside the styled wrapper.
3. The existing adjacent-run merge (`textRuns`, keyed on `bound`) is unchanged except that a run carrying a `style` is never merged into a neighbour, regardless of whether the neighbour's style would be identical. No style-equality comparison is added.

### B. Checkbox glyph

4. A new node type, `checkbox`, the 18th entry in `NODE_TYPES`, with one property: `checked` (`Expr`, required). No `size` or glyph-choice property in v1; sizing uses the common `width`/`height` every node already accepts.
5. `checked` evaluates through `env.binder.condition`, the same function `node.when` already uses: no missing-data diagnostic, `isTruthy` of whatever the expression evaluates to. The RDT gains `RdtCheckbox { kind: 'checkbox', checked: boolean }`.
6. Rendering is one small, self-generated inline SVG (a square, with a checkmark path only when `checked` is true), the same trust model `qr`/`barcode` already use: fully constructed from validated internal data, not raw passthrough.
7. `checked` is checked for scope violations the same way `when` is, and walked by `checkBindings` with the `'none'` kind (no `BINDING_TYPE` check), since a condition has no single expected data shape.

## Consequences

- Schema 1.0.0 documents are unaffected. 1.1.0 documents without a wrapped `content` item or a `checkbox` node are unaffected; their RDT and rendered output do not change (the four reference documents stay byte-identical).
- No new diagnostic codes. `UNSAFE_STYLE_VALUE` (styled runs) and `SCOPE_VIOLATION` (`checkbox.checked`) are existing codes, reused.
- No new reuse mechanism, no new expression function, no new binding scope.
- Each of A and B is implemented, tested and committed as its own step, with its real `pnpm run package:check` delta measured and reported against the ADR 0060 pool before the next step begins.
