# Template schema v1 and structural validation (Phase 1, M2)

Public from `docstudio/core`: `TEMPLATE_SCHEMA`, `TEMPLATE_SCHEMA_VERSION`, `NODE_TYPES`, the template types, `validateTemplateStructure`, `createCfworkerValidator` and the `SchemaValidator` port.

The schema is plain JSON data (JSON Schema 2020-12) and the TypeScript types are written by hand. A conformance test keeps them in step: a typed random generator must always produce templates the schema accepts, and a mutation suite must be rejected at the expected JSON Pointer.

## Template

| Property                    | Type                     | Notes                                                    |
| --------------------------- | ------------------------ | -------------------------------------------------------- |
| `schemaVersion`             | string, required         | Semantic version such as `1.0.0`                         |
| `body`                      | array of nodes, required | At most 10,000 entries (and `maxTemplateNodes` overall)  |
| `id`, `name`, `description` | strings                  | `id` matches the node id pattern                         |
| `config`                    | object                   | `page`, `locale`, `missingData`, `tokens`, `theme`       |
| `styles`                    | map                      | Named styles, each a style object                        |
| `imports`                   | array                    | `{ alias, ref }` where `ref` is `name@major.minor.patch` |
| `page`                      | object                   | `header` and `footer` regions: `{ height, children }`    |

Every object is closed except open maps (`tokens`, `styles`, component `props` and `slots`). Unknown properties are errors.

`locale` is a language tag of 2 or 3 letters followed by subtags of 1 to 8 letters or digits, so Unicode extensions such as `ar-u-nu-arab` are valid. Configuration resolution checks the tag with the runtime and replaces one it cannot use with `en` and a `SCHEMA_VIOLATION` warning (ADR 0048).

`config.page`: `size` (`A3`, `A4`, `A5`, `A6`, `Letter`, `Legal`, or `{ w, h }` in millimetres), `orientation`, `margins`, `direction` (`ltr` or `rtl`), `mode` (`flow` or `fixed`), `background`. `config.missingData`: `blank`, `placeholder`, `warn` or `error`.

## Nodes

All nodes share `id` (required) and optional `name`, `style`, `styleRef`, `styleWhen` (array of `{ when, style }`), `when`, `frame`, `width`, `height` and `break`. `type` selects the node:

| Type         | Required              | Own properties                                                                                        |
| ------------ | --------------------- | ----------------------------------------------------------------------------------------------------- |
| `text`       | `content`             | `content`: array of expressions (strings or expressions)                                              |
| `image`      | `src`                 | `alt`, `fit`                                                                                          |
| `divider`    |                       | `thickness`, `color`, `line`                                                                          |
| `shape`      | `shape`               | `fill`, `stroke`, `strokeWidth`, `radius`                                                             |
| `stack`      | `children`            | `gap`, `align`                                                                                        |
| `row`        | `children`            | `gap`, `align`, `justify`                                                                             |
| `grid`       | `columns`, `children` | `gap`                                                                                                 |
| `fixed`      | `size`, `children`    | `size`: `{ w, h }`                                                                                    |
| `section`    | `children`            | `config`: `direction`, `tokens`, `style`                                                              |
| `table`      | `columns`             | `source`, `rows`, `headerStyle`, `footer`, `repeatHeader`, `zebra`, `emptyState`, `rowBreak`, `rules` |
| `repeater`   | `source`, `children`  | `as`, `empty`                                                                                         |
| `pageNumber` |                       | `format`                                                                                              |
| `qr`         | `value`               | `size`                                                                                                |
| `barcode`    | `value`, `format`     | `format`: `code128`, `code39`, `ean13`; height comes from the common `height`                         |
| `component`  | `ref`                 | `props` (open object), `slots` (map of node arrays)                                                   |
| `slot`       | `slot`                | Placeholder for caller content inside a component template; invalid elsewhere (ADR 0015)              |

`image.src` must be an asset reference (`asset:` followed by an identifier) or an `https` URL without whitespace, quotes or angle brackets. Other schemes (`javascript:`, `data:`, `file:`, `http:`) are rejected structurally. Resolving assets is a host concern.

Table columns have `id`, `header` and optional `cell`, `width` (`{ mode: auto | fixed | percent, value }`), `align`, `visible` and `style`. A footer row has `cells`, each with `text`, `expr`, `span` and `align`.

`frame` (`x`, `y`, optional `w`, `h`, `rotate`, `z`) is accepted on any node by the schema. Placing frames only inside `fixed` regions is checked later, in semantic validation (M7).

## Expressions

Structurally an expression is a literal (`null`, boolean, number, string), a path `{ path, fallback? }` or a call `{ fn, args, of? }`, with at most 64 arguments. Whether a function exists, its arity, evaluation limits and scope rules are checked by the expression engine (M3) and semantic validation (M7), not by the schema.

## Style

A style object accepts only known properties: `fontSize`, `fontWeight`, `fontStyle`, `fontFamily`, `color`, `background`, `textAlign`, `lineHeight`, `letterSpacing`, `padding`, `margin`, `border`, `opacity`, `direction`, `whiteSpace`, `overflowWrap` and `textDecoration`. Values are constrained so that nothing can carry CSS injection: colours are hex values, plain colour names or token references; font families allow only letters, digits, space, comma, underscore and hyphen; numbers have ranges; enumerations are closed. `url()`, `expression()`, semicolons, braces and quotes are rejected. A token reference is `{ token: name }`. Text properties set on a container (`stack`, `row`, `grid`, `fixed`, `section`, `table`, `component`) apply to the content inside it unless that content sets its own; `background`, `padding`, `margin`, `border` and `opacity` apply to the node itself only.

## Borders and divider lines

`style.border` takes `width` (millimetres, 0 to 100), `color`, `style` (`solid`, `dashed`, `dotted`, `none`) and `radius`, which apply to all four sides. Since schema 1.1.0 it also takes the sides `top`, `end`, `bottom` and `start`, each an object with `width`, `color` and `style`. `end` and `start` are logical: with a right to left direction `start` is the right edge. A side inherits any value it does not set from the border itself, then from the defaults (0.3 mm, `solid`, `#000000`), so `{ "bottom": { "width": 0.5 } }` draws a single black line under the node.

- A border with sides and no `width`, `color` or `style` of its own draws only the listed sides. A border with only `radius` and no sides keeps drawing the full default border it always drew.
- `style: "none"` on a side removes that side, so `{ "width": 0.3, "top": { "style": "none" } }` is a border on three sides.
- Across layers (document, section, named style, node) sides merge field by field and the later layer wins.
- Side values are validated like every other style value: a malformed colour, a negative width or an unknown line style fails validation, and a render rejects the same values with `UNSAFE_STYLE_VALUE` at `<node>/style/border/<side>`.

A `divider` draws a horizontal rule. `thickness` is in millimetres, `color` a colour, and `line` (`solid`, `dashed` or `dotted`, default `solid`) the line pattern. The property is `line` because `style` on every node is the style object.

## Table rules

A `table` takes `rules`, an object with the optional lines `rows`, `columns`, `outer`, `header` and `footer`. Each line is `{ width?, color?, style? }` with the same values and defaults as a border side (0.3 mm, `solid`, `#000000`; `style: "none"` draws nothing).

- `rows`: the horizontal line between two consecutive body rows.
- `columns`: the vertical line between two adjacent columns, in the header, the body and the footer.
- `outer`: the frame around the whole table (top of the header, bottom of the last row, start of the first column, end of the last column).
- `header`: the line under the header row. Falls back to `rows` when not given.
- `footer`: the line between the last body row and the first footer row. Falls back to `rows` when not given.

When `rules` is present, even as `{}`, the built-in lines of the table (the light line under every row and the heavier line under the header) are removed and only the lines you list are drawn. A table without `rules` renders exactly as before. `start` and `end` are logical, so a right to left table mirrors its column lines and frame.

Precedence, from lowest to highest: `rules`, a column `style`, a row `style`, a cell `style`. A `border` set by a column, row or cell replaces the rule on the edges it sets; a full `border` (width, color or style) replaces all four edges of that cell, a side such as `bottom` only that edge. A column or cell border is written after the rule, so it wins on its own edge. A row border replaces the rule on that row's edge instead of competing with it. Style locks do not apply to `rules`, which are template structure rather than a style layer.

The closing line under the last footer row is written with `!important`, because the built-in footer style removes the line under footer cells with a more specific selector. It is not written when the footer row or the footer cell sets its own border on that edge, so explicit styling is never overridden. A footer cell's own bottom border is itself removed by that built-in selector in every table, with or without `rules`; use `outer` or `footer` to draw the line under a footer.

Schema 1.1.0 properties are accepted in templates that declare 1.0.0, because validation runs after the identity migration (ADR 0050).

## Structural validation

```
validateTemplateStructure(input, { limits?, validator? }) -> { valid, diagnostics }
```

1. A single iterative scan checks that the input is plain JSON and enforces the JSON limits and `maxTemplateNodes`. A violation returns `LIMIT_EXCEEDED` or `INVALID_JSON_VALUE` immediately, so the schema validator never sees unbounded input.
2. The validator checks the input against `TEMPLATE_SCHEMA`. The default adapter runs a fast pass that stops at the first problem; only when that fails does it run the detailed pass that collects violations. Wrapper errors are dropped, `anyOf` branch noise is reduced to one diagnostic, and results are capped at `maxDiagnostics`.
3. Each violation becomes a `SCHEMA_VIOLATION` diagnostic whose `path` is the JSON Pointer of the offending value. A validator that throws yields `VALIDATOR_FAILURE`.

The function never throws and never mutates its input. The compiled default validator is created once and reused; it holds no data about inputs.

## Validator port

```
interface SchemaValidator { check(instance, maxIssues): { valid, issues: { pointer, keyword, message }[] } }
```

`createCfworkerValidator(schema)` is the default implementation (`@cfworker/json-schema`, ADR 0008). Any object with the same shape can be passed as `options.validator`, for example an Ajv-based validator in a host that permits code generation.

## Schema authoring rules (ADR 0008)

Only approved keywords are used (enforced by a test); node types are discriminated with an `if`/`then`/`else` chain, never `oneOf` over recursive references; `$dynamicRef`, `$anchor`, `unevaluated*`, `$id` and remote references are not used.

## Performance

Median validation time on macOS (Node 24) for generated templates: 259 nodes 9 ms, 1,555 nodes 54 ms, 9,331 nodes 320 ms. An invalid 1,555-node template with one error takes 45 ms. See `validation/artifacts/benchmarks/core-m2-validation.json` and `pnpm run bench`.

## Table rows and formatting

A table can hold fixed rows next to or instead of data rows. `source` is optional: a table without it shows only `rows`.

- `rows`: fixed body rows, shown before the data rows. A row is `{ cells, style? }`. A cell is `{ text?, expr?, span?, align?, style? }`: literal text or an expression, the number of columns it covers, an alignment and a style. Rows may not span more columns than the table has (diagnostic `INVALID_TABLE`).
- `footer`: the same row and cell shape, evaluated with `$rows` available.
- Table `style` text properties (font size, colour, weight and so on) apply to header, body and fixed cells unless a `headerStyle`, column `style` or cell `style` sets them.
- `headerStyle`: a style applied to every header cell. A column may add `headerStyle` for its own header cell.
- Resolved tree: `rows` contain the fixed rows first, then the data rows. Cells carry `span`, `align` and `style` when set. Columns carry `headerStyle`, and the table carries `headerStyle`.
- Styles go through the same whitelist as every other style. An empty fixed cell renders a non breaking space so the row keeps its height.

The change is additive: templates written before it remain valid. See ADR 0039.
