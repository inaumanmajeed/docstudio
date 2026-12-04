# Data binding and missing-data policies (Phase 1, M5)

Public from `docstudio/core`: `createBinder`, `createItemCursor`, `enterItem`, `enterProps`, `checkJsonData`, `isTruthy`, `DEFAULT_PLACEHOLDER` and the related types. Decision record: ADR 0011. Expressions themselves are described in `expressions.md`.

## Data

Data is arbitrary JSON. No schema is needed or consulted. `checkJsonData(data, limits?)` bounds it before use (depth, value count, string and array length, keys per object) and reports non-JSON values with a JSON Pointer, never throwing. The template-node limit is not applied to data, so rows that happen to have `id` and `type` fields are fine. Keys such as `__proto__` and `constructor` are ordinary keys; lookups read own properties only.

## Scopes

A `Scope` is `{ root, current, parent?, index?, rows?, props?, alias? }`. Paths reach it with `$root`, `$parent` (repeatable), `$item`, `$as.name`, `$index`, `$count`, `$rows` and `$props` (see `expressions.md`). To bind inside a repeater or table:

- `createItemCursor(parentScope, rows, alias?)` returns `at(index)`, which yields the scope for that row. It reuses one scope object, so a scope is valid only until the next `at` call; use it immediately. This is what makes iterating 100,000 rows cheap.
- `enterItem(parent, item, index, rows, alias?)` creates an independent scope when one must be kept.
- `enterProps(scope, props)` adds the properties passed to a reusable component.

Cursors nest: the scope of a nested repeater has the outer row as its `$parent`, so `$parent.$parent` climbs two levels.

## What a binding found

| Found                   | Text binding                                              | Collection binding                         |
| ----------------------- | --------------------------------------------------------- | ------------------------------------------ |
| `undefined`             | `missing`                                                 | `missing`                                  |
| `null`                  | `null` (treated like missing)                             | `null` (treated like missing)              |
| `""`                    | `empty`: shown as empty text, no diagnostic               | `wrongType`                                |
| `[]`                    | `wrongType`                                               | `empty`: a valid empty list, no diagnostic |
| string, number, boolean | `present` (zero and `false` are shown as `0` and `false`) | `wrongType`                                |
| non-empty array         | `wrongType`                                               | `present`                                  |
| object                  | `wrongType`                                               | `wrongType`                                |

A table's empty-state and a repeater's `empty` content are a template matter, so an empty array is never reported as missing.

## Policies

`missing` and `null` are acted on by the policy; `empty` and `present` never are.

| Policy                  | Text shown                             | Diagnostic             | Failed |
| ----------------------- | -------------------------------------- | ---------------------- | ------ |
| `blank`                 | empty                                  | none                   | no     |
| `placeholder` (default) | the placeholder, `-` unless configured | none                   | no     |
| `warn`                  | empty                                  | `MISSING_DATA` warning | no     |
| `error`                 | empty                                  | `MISSING_DATA` error   | yes    |

A collection binding returns an empty list under every policy and uses the same diagnostics. A wrong-type value always produces a `WRONG_TYPE` diagnostic, a warning, or an error under `error` (which also marks the binding failed). Under `placeholder` the placeholder is shown for a wrong-type text; under the other policies the text is empty. Diagnostics carry the binding's JSON Pointer (the `basePath` given when the expression was parsed). A binding also fails when evaluation reports an error, for example hitting a limit.

The policy comes from the binder (`createBinder({ policy })`, normally the effective configuration's `missingData`) and may be overridden per call. Setting the placeholder text is a binder option. A per-binding override stored in the template is not part of schema v1.

## Fallbacks

A path's `fallback` replaces only `undefined`. `null`, `""`, `0` and `false` are values and stay. Fallbacks chain (`{ path, fallback: { path, fallback: ... } }`) and the policy applies to whatever remains. The trace records when a fallback was used.

## Binder

`createBinder({ policy?, placeholder?, limits?, formatters?, trace? })` returns:

- `bindText(expression, scope, policy?)` returns `{ text, state, failed }`.
- `bindSegments(segments, scope, policy?)` binds a list (a text node's `content`) and concatenates it. The state is the first non-present state; the result is failed if any segment failed.
- `bindCollection(expression, scope, policy?)` returns `{ items, state, failed }`. `items` is the source array itself, not a copy; more than `maxRepeaterRows` rows is a `LIMIT_EXCEEDED` error and an empty list.
- `condition(expression, scope)` returns a boolean using the expression truthiness rules. Missing data is false, and no policy applies.
- `report()` returns `{ diagnostics, trace, traceTruncated }`.

A binder collects diagnostics, including those from expression evaluation, up to `maxDiagnostics`. Expressions are parsed once (`parseExpression`) and reused for every row.

## Trace

With `trace: true` each binding records `{ pointer, label, kind, valueType, state, usedFallback, outcome, preview }`: the expression's location, its path text or function name, what kind of expression it was, the JavaScript type found, the classification, whether a fallback supplied the value, what happened (`value`, `empty`, `blank`, `placeholder`, `warned`, `failed`) and a preview truncated to 80 characters. Entries are capped by `maxTraceEntries` (default 10,000) and `traceTruncated` says so. With tracing off nothing is recorded and nothing extra is evaluated.

## Performance

Median times on macOS (Node 24), 100,000 rows with a reused cursor: a present text value 64 ns each; a missing value under `placeholder` 82 ns; a computed value 120 ns; a four-segment text 272 ns; a collection source 79 ns; a missing value under `warn` 123 ns (diagnostics are capped); tracing on 101 ns. `checkJsonData` over a 600,000-value dataset takes 24 ms. See `validation/artifacts/benchmarks/core-m5-binding.json` and `pnpm run bench`.
