# Configuration cascade, locks, tokens and themes (Phase 1, M4)

Public from `docstudio/core`: `resolveConfig`, `enterSection`, `createStyleResolver`, `resolveStyleLayer`, `resolveColorValue`, `mergeResolved`, `normalizeSpacing`, `resolvePageDimensions`, `compileLocks`, `validateApplicationConfig`, `isApplicationConfig`, `ENGINE_DEFAULTS` and the related types. Decision record: ADR 0010.

## Layers and precedence

From lowest to highest:

1. Engine defaults (`ENGINE_DEFAULTS`): A4 portrait, 15 mm margins, left to right, flow mode, locale `en`, missing data `placeholder`, and a base style (Noto Sans 10 pt, line height 1.4, black, start aligned).
2. Application configuration, supplied by the host: any template setting plus a base `style`, named `styles`, `themes` and `locks`.
3. Theme: the application's token set chosen by name (`theme`).
4. Template: `config` (page, locale, missing data, tokens, theme) and named `styles`.
5. Section: a `section` node's `config` (direction, tokens, style) for its subtree.
6. Named style (`styleRef`), then the node's own `style`, then each matching `styleWhen` entry in order.

Tokens layer as application, then theme, then template, then section. Named styles are the application's, overridden by the template's of the same name. `resolveConfig({ application?, template?: { config?, styles? } })` returns the effective configuration, a scope for resolving nodes, a hash and diagnostics.

## Locks

`application.locks` is a list of path patterns such as `page.size`, `tokens.*`, `style.fontFamily`, `locale`, `missingData`, `theme`, `styles.heading`. A pattern locks every path of which it is a prefix, and `*` matches exactly one segment. So `page` locks all page settings, `tokens.*` locks every token, `style.border.width` locks only that property, and `style.border` locks all border properties.

A lock freezes the value at the end of the application tier (engine default, application value, application theme). Template, section, named-style, node-style and conditional-style layers cannot change it; an overriding value is ignored and a `LOCKED_PROPERTY` warning names its JSON Pointer, for example `/config/page/size`, `/styles/title/fontFamily` or `/body/3/style/color`. Application-supplied styles are not subject to locks; they define the locked values. A lock can only be set by the application.

Pattern syntax is `segment(.segment){0,7}` with letters, digits, `_`, `-` and `*`. A malformed pattern is an `INVALID_LOCK` error and is ignored; an unknown first segment is a warning and still applies.

Lock paths: `page.size`, `page.orientation`, `page.margins`, `page.direction`, `page.mode`, `page.background`, `locale`, `missingData`, `theme`, `tokens.<name>`, `styles.<name>`, `style.<property>`, `style.border.<width|color|style|radius|top|end|bottom|start>`. Locking `style.border.top` locks the whole top side. A section's direction override is checked against `page.direction`.

## Tokens

A token is a string or a number. A style references one as `{ "token": "name" }` for `fontSize`, `fontFamily`, `color`, `background` and `border.color`; node properties that take a colour (divider, shape) resolve through `resolveColorValue`. Lookup reads own properties of null-prototype maps, so `__proto__`, `constructor` and other inherited names are plain keys or unknown tokens, never prototype access.

A token value that reaches a style must pass the same pattern as a literal value: colours are hex values or plain colour names, font families allow only letters, digits, space, comma, underscore and hyphen, font sizes are numbers from 1 to 1000. A value that fails is an `INVALID_STYLE_VALUE` warning and the property is dropped. Literals are re-checked at resolution time as well. This keeps tokens, which are free-form strings, from carrying CSS injection such as `red; background:url(x)`.

An unknown token is an `UNKNOWN_TOKEN` warning at the referencing property. An unknown theme is `UNKNOWN_THEME`; an unknown `styleRef` is `UNKNOWN_STYLE` at `<node>/styleRef`.

## Resolved style

`ResolvedStyle` has plain values only: tokens substituted, `padding` and `margin` normalized to `[top, right, bottom, left]` (one value is all sides, two are vertical and horizontal, three are top, horizontal, bottom), borders merged property by property. It is frozen. The compiler cascades the text properties CSS inherits (`fontSize`, `fontWeight`, `fontStyle`, `fontFamily`, `color`, `textAlign`, `lineHeight`, `letterSpacing`, `direction`, `whiteSpace`, `overflowWrap`, `textDecoration`) from a container to its descendants, in this order: document or section style, inherited values, then the node's own styles. `background`, `padding`, `margin`, `border` and `opacity` never cascade. A table passes its text properties to its header cells, column cells and fixed cells. ADR 0046.

## Style resolver

`createStyleResolver(scope)` returns `resolve(node, pointer, evaluate, inherited?)` for any object with optional `style`, `styleRef` and `styleWhen`. `inherited`, when given, is a resolved style of inheritable text properties that sits between the scope style and the node's own styles; results are cached per distinct `inherited` object. `evaluate(condition, pointer)` is supplied by the caller (compile uses the expression engine). Caching: a node object without conditions is resolved once, nodes that only reference the same named style share one result, and named styles are resolved once. Diagnostics from a shared named style are returned on first use only, so thousands of identical nodes do not repeat them. Nodes with `styleWhen` are re-evaluated each call.

## Sections

`enterSection(scope, config, pointer)` returns a child scope with the section's tokens, style and direction applied, subject to locks; with no configuration it returns the same scope. Scopes nest.

## Application configuration

`validateApplicationConfig(input)` checks it with the structural validator port against a closed schema that reuses the template's style, spacing, colour and token definitions (`APPLICATION_CONFIG_SCHEMA`). `isApplicationConfig` is the matching type guard. Neither throws.

## Page size

`resolvePageDimensions({ size, orientation })` returns millimetres: A3 297 x 420, A4 210 x 297, A5 148 x 210, A6 105 x 148, Letter 215.9 x 279.4, Legal 215.9 x 355.6, or a custom `{ w, h }`; landscape puts the longer side first.

## Reproducibility

Inputs are never mutated. Results are frozen. The effective configuration is hashed with the canonical JSON hash (`sha256:` prefix), independent of key order, so a compiled document can record exactly which configuration produced it.

## Diagnostics

| Code                                              | Severity         | When                                                                |
| ------------------------------------------------- | ---------------- | ------------------------------------------------------------------- |
| `LOCKED_PROPERTY`                                 | warning          | A layer tried to change a locked path                               |
| `UNKNOWN_THEME`, `UNKNOWN_TOKEN`, `UNKNOWN_STYLE` | warning          | A name does not exist                                               |
| `INVALID_STYLE_VALUE`                             | warning          | A literal or token value fails its pattern, or spacing is malformed |
| `INVALID_LOCK`                                    | error or warning | A lock pattern is malformed or has an unknown root                  |

## Performance

Median times on macOS (Node 24): resolving 20 tokens and 10 styles takes 0.07 ms; 1,000 tokens and 500 styles take 2.2 ms. Resolving 20,000 nodes takes 2 ms when they share a named style (100 ns per node), 43 ms when each has its own style (2.2 microseconds per node) and 59 ms with a named style plus two conditions (2.9 microseconds per node). See `validation/artifacts/benchmarks/core-m4-config.json` and `pnpm run bench`.
