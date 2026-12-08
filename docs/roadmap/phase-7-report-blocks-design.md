# Phase 7 design: styled text runs, checkbox glyph, watermark

Status: proposal for owner approval. Nothing in this document is implemented.

Covers capability 7 of the approved order. Three sub-features, each domain neutral: a bank statement bolds its balance the same way a report bolds an abnormal result; a form's checkbox and a report's checkbox are the same node; a draft watermark and a confidential watermark are the same mechanism with different text.

Narrower than the old `phase-7-plan.md` workstream 7 line ("checkbox and radio nodes, formatted text runs, signature and ruled lines, watermark, first page letterhead, PDF metadata and tagged PDF"), matching how capability 6 was already narrowed from its own older line. This proposal covers only what the current owner-approved order names: styled text runs, checkbox glyphs (not radio), watermark. Radio, signature and ruled lines, letterhead, PDF metadata and tagged PDF stay out of scope here.

## A. Styled text runs

### Why

`text.content` is an array of expressions concatenated into one paragraph with one style. There is no way to bold one word in a sentence ("Result: **Positive**", "Total: **$1,245.00**") without splitting it into two sibling `text` nodes side by side, which breaks wrapping, since each node is its own flow box.

### Precedent already in the codebase

`table` cell and row styles already solve exactly this shape of problem: a cell gets its own optional `style`, resolved at compile time through the same style resolver every node uses (`src/core/config/styles.ts`'s `resolveStyleLayer`, called via `ctx.resolver.resolve` in `src/core/compile/table.ts:157-161`), stored in the RDT as a plain `ResolvedStyle`, and turned into CSS at render time by `styleDeclarations`/`styleCss` (`src/render/table.ts:33-44`, `src/render/style-css.ts`), the same whitelisted-property pipeline as every other style, with the same `UNSAFE_STYLE_VALUE` diagnostic. Styled text runs reuse this verbatim; nothing new is invented at the style layer.

### Schema (1.1.0, additive)

A `text.content` item becomes `Expr | { text: Expr; style?: Style }`. A bare item (string, number, boolean, null, `PathExpr`, `CallExpr`) behaves exactly as today. A wrapped item carries a `style` (the same `Style` object every node already accepts) applied only to that run.

```json
{
  "id": "result",
  "type": "text",
  "content": ["Result: ", { "text": { "path": "lab.value" }, "style": { "fontWeight": "bold" } }]
}
```

Structurally unambiguous: `PathExpr` and `CallExpr` are closed schemas with no `text` property, so a wrapped item (which requires `text`) can never be confused with a literal path or call expression, and `anyOf` resolves without a discriminator keyword.

### Compile and RDT

`RdtRun` gains an optional `style?: ResolvedStyle`. `textRuns` (`src/core/compile/text-runs.ts`) resolves a wrapped item's `style` through the same resolver `table.ts` already calls, attaches it to that run, and does not merge a styled run into its neighbour even when the neighbour has the same `bound` state (today's merge only ever checks `bound`; this keeps that check unchanged and simply skips merging whenever either side carries a style, rather than adding a style-equality comparison, since the common case is a handful of styled runs per paragraph, not a merge-sensitive hot path).

### Rendering

`renderRuns` (`src/render/common.ts`) wraps a styled run in `<span class="...">`, using the same `classAttr`/`env.sheet.className` machinery every node's style already goes through, nested outside the existing `<bdi>` wrapper when the run is also bound (`<span class="..."><bdi>text</bdi></span>`), so bidirectional isolation is unaffected by styling. No new CSS mechanism, no per-target branching.

### Test matrix

| Area       | Cases                                                                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema     | A bare item and a wrapped item in the same `content` array; a wrapped item with no `style`; a malformed wrapper (`text` missing) rejected                                 |
| Compile    | A literal wrapped run, a bound wrapped run, an unresolved/rejected style property producing `UNSAFE_STYLE_VALUE`, adjacent styled runs stay separate (no incorrect merge) |
| Render     | Resolved style becomes a scoped class; bound and literal styled runs both render; an RTL case confirms a styled run still mirrors like plain bound text                   |
| Regression | Unstyled `content` arrays produce byte-identical output to today (the four reference documents)                                                                           |

## B. Checkbox glyph

### Why

A report or form commonly needs a filled-in or empty box bound to a boolean (an abnormal-flag indicator, a form field, a terms checkbox), independent of any specific font's checkbox glyph rendering (the project's own finding that font choice affects text-layer fidelity in the Arabic/Urdu PDF path argues against relying on a Unicode glyph such as `☑`/`☐` for something that must look identical across screen, print and PDF).

### Schema (1.1.0, additive)

One new node type, `checkbox`, the 18th entry in `NODE_TYPES`.

```json
{ "id": "abnormal", "type": "checkbox", "checked": { "path": "lab.abnormal" } }
```

| Property  | Type             | Notes                                                                 |
| --------- | ---------------- | --------------------------------------------------------------------- |
| `checked` | `Expr`, required | A literal `true`/`false` or a bound expression, evaluated like `when` |

No `size` or glyph-choice property in v1: sizing uses the common `width`/`height` a node already accepts (as `image` does), and the glyph itself is one fixed, self-generated mark (a square with a checkmark when true, an empty square when false), not a picker.

### Compile and RDT

`checked` evaluates through `env.binder.condition(env.expression(node.checked, '{origin}/checked'), ctx.scope)`, the exact function `node.when` already uses (`src/core/compile/build.ts:87-88`) and `src/core/binding/binder.ts:257-259`: no missing-data diagnostic, `isTruthy` of whatever the expression evaluates to, matching how a condition is already treated everywhere else in the schema. The RDT gains `RdtCheckbox { kind: 'checkbox', checked: boolean }`.

### Rendering

A small, self-generated inline SVG, the same trust model `qr`/`barcode` already use (`src/render/barcode.ts`'s `barcodeSvg`: fully constructed from validated internal data, not raw passthrough, so it is not the "unsanitized SVG" security.md warns against): a square outline, filled with a checkmark path only when `checked` is true. No per-target branching.

### Semantic and binding checks

`checkExpression` runs on `checked` for scope violations, same as `when`; `checkBindings` walks it with the `'none'` kind (no `BINDING_TYPE` check), same as `when`, since a condition has no single expected data shape.

### Test matrix

| Area     | Cases                                                                                                            |
| -------- | ---------------------------------------------------------------------------------------------------------------- |
| Schema   | Literal `true`/`false`, a bound path, 1.0.0 documents reject the unknown node type                               |
| Compile  | Bound true, bound false, missing data (falsy), a non-boolean truthy/falsy value coerces the same way `when` does |
| Render   | Checked and unchecked SVG differ only in the checkmark path; screen, print and pdf identical                     |
| Semantic | A scope violation inside `checked` is reported at `/checked`                                                     |

## C. Watermark

### Why

A draft, confidential or sample marking repeated on every page, independent of body content length, the same idea `page.header`/`page.footer` already solve for "content that must appear on every page without the author repeating it."

### The open question: which repeat mechanism

This is the one point in capability 7 that needs an owner decision before work starts, because the codebase already contains two different ways to repeat content across PDF pages, built for different reasons, with very different cost profiles:

1. **Plain CSS, `position: fixed`.** By the CSS Paged Media spec, a fixed-position element in the document repeats on every printed page. This needs no new rendering mechanism: one element, rendered once, with `opacity`, `transform: rotate(...)` and a style, reusing the exact text-run/style machinery from part A above. Cheap, but unverified in this codebase: there is no existing test proving Chromium's Playwright PDF path (or the browser-print fallback) repeats a `position: fixed` element on every page of a real multi-page document.
2. **The existing page-furniture path.** `page.header`/`page.footer` are not CSS-repeated: they are arbitrary `TemplateNode[]` regions measured and composed per page by the server (`src/server/furniture.ts`, ADR 0053/0054), because arbitrary rich content cannot live in a CSS `@page` margin box. This mechanism is proven (the 627-page regression baseline) but is also where the two largest bundle deltas in this entire phase came from (ADR 0056: +3,840 render / +4,000 designer for the furniture-overlay rendering mode itself). A watermark does not need that mechanism's actual reason for existing, conditional per-page `show` rules (first/last/odd/even), since a watermark is the same on every page; reusing it here would mean paying rendering-mode complexity for a feature that does not need the one thing that mode is for.

Recommendation: verify option 1 first, cheaply, before deciding. A single focused test, rendering a real multi-page fixture (reusing the existing 627-page baseline document or a short synthetic multi-page one) through the actual server PDF path with a `position: fixed` marker element, then extracting text per page (the project's own established PDF-testing method, `testing.md`: "check page count, extracted text order") to confirm the marker text appears on every page, not just the first. If it holds, implement watermark as a single always-on `position: fixed` element and avoid the furniture/overlay path and its cost entirely. If it does not hold, the fallback is to model watermark as a third, always-shown furniture region slot alongside header/footer, accepting that mechanism's proven repeat guarantee at the cost of touching the more expensive rendering mode.

### Schema if option 1 is confirmed (1.1.0, additive)

A new optional `watermark` on the existing `Template.page` (`PageFurniture`), a sibling of `header`/`footer`, not a body node:

```json
{
  "page": {
    "watermark": {
      "text": ["DRAFT"],
      "opacity": 0.12,
      "rotate": -30,
      "style": { "fontSize": 72, "fontWeight": "bold" }
    }
  }
}
```

| Property  | Type                             | Notes                                                                |
| --------- | -------------------------------- | -------------------------------------------------------------------- |
| `text`    | array of expressions, required   | Same shape as `text.content`, including part A's styled runs         |
| `opacity` | number, 0 to 1, default 0.12     |                                                                      |
| `rotate`  | number, -360 to 360, default -30 | Degrees, same convention as `frame.rotate`                           |
| `style`   | style object                     | Applied to the whole watermark text, same `Style` as everywhere else |

### Compile and RDT

`text` compiles through the same `textRuns` function `text` nodes use; `style` resolves through the same resolver. The RDT's page object gains an optional `watermark: { runs: RdtRun[], opacity: number, rotate: number, style?: ResolvedStyle }`.

### Rendering

One `<div class="ds-watermark">` with `position:fixed; inset:0; display:flex; align-items:center; justify-content:center; pointer-events:none; white-space:nowrap`, resolved `opacity` and `transform:rotate(...)` from the common CSS helpers already used for `frame.rotate`, containing `renderRuns` of the resolved text, styled through the common style pipeline. Rendered once per document regardless of page count, by design, since the repeat happens at print/PDF time, not in the HTML.

### Test matrix

| Area                       | Cases                                                                                                                                                                   |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spike (before schema work) | The `position:fixed` repeat claim, verified against a real multi-page PDF through the server path, with evidence                                                        |
| Schema                     | Literal and bound `text`, `opacity`/`rotate` range validation, 1.0.0 documents unaffected (no `watermark` key)                                                          |
| Compile                    | Styled and bound watermark text resolves like a `text` node's content                                                                                                   |
| Render                     | Rotation and opacity reflected in CSS; RTL: watermark text mirrors like any other bound text                                                                            |
| PDF                        | Multi-page document confirms the watermark text is extractable on the first and last page (and, if the spike used a synthetic document, the real 627-page baseline too) |
| Regression guard           | The four reference documents (no `watermark`) are unaffected and their pinned HTML hashes stay identical                                                                |

## Bundle impact

Parts A and B touch `core` (schema, types, compile, binder reuse) and a small `render` addition each: A reuses the existing style pipeline so its render cost is mostly the span-wrapping branch in `renderRuns`; B is a new small render case, comparable in scale to `barcode.ts` per ADR 0060's own estimate but likely smaller since there is no bar-pattern math, just one fixed SVG shape toggled by a boolean. C's cost depends entirely on which mechanism the spike confirms: the `position:fixed` path is cheap (reuses A's text-run/style code, one render branch); the furniture-region fallback is unknown until measured, and would be the slice most likely to need its own supplemental decision, the same way ADR 0060 already flagged capability 8 (icon registry) as the one most likely to need one. Implementation order: A, then B, then C's spike, then C's schema and render, each its own commit, measuring and reporting the real bundle delta after every slice, against the ADR 0060 pool (current headroom after capability 6: core 7,850 / 3,853 gzip, render 6,692 / 2,172 gzip, designer 9,758 / 3,112 gzip).

## Decisions for the owner

1. Approve the three-part scope (styled text runs, checkbox, watermark; no radio, signature, ruled lines, letterhead, PDF metadata or tagged PDF).
2. Approve part A's schema (`content` items become `Expr | { text, style? }`) and the no-merge-when-styled simplification.
3. Approve part B's schema (`checkbox` node, `checked: Expr` only, no `size`/glyph-choice property in v1) and the self-generated-SVG rendering approach.
4. Decide part C's repeat mechanism: run the `position:fixed` spike first and let the evidence decide (recommended), or go straight to the furniture-region fallback without spiking.
5. Approve implementing and committing A, B and C as three separate steps within this one capability, each measured and reported on its own, rather than one combined commit.
