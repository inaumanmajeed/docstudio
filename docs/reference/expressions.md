# Expression language and API (Phase 1, M3)

Public from `docstudio/core`: `parseExpression`, `createEvaluator`, `evaluateExpression`, `rootScope`, `EXPRESSION_FUNCTIONS`, `isFunctionName` and the related types. Design record: ADR 0006. The original proof of concept is `validation/g6-expressions`.

## Shape

```
Expr := null | boolean | number | string
      | { "path": string, "fallback"?: Expr }
      | { "fn": name, "args": Expr[], "of"?: Expr }
```

Literals are bare JSON. An object has exactly a `path` key (plus optional `fallback`) or an `fn` key (plus `args` and optional `of`). Any other key, or any other kind of value, is rejected. Arrays and objects are never literals. No JavaScript is ever evaluated.

## Two phases

1. `parseExpression(input, { limits?, basePath? })` validates untrusted input once and returns `{ expression, diagnostics }`. It checks the shape, that the function exists and its arity, nesting depth, node count, literal size and path syntax, and it pre-parses every path into segments. `basePath` is a JSON Pointer prefix (for example the pointer of the template node) so diagnostics carry full template paths. It never throws.
2. `createEvaluator({ limits?, formatters? })` returns an evaluator whose `evaluate(expression, scope)` can be called many times, for example once per table row. It reuses its internal state, allocates no result diagnostics when there are none, and never throws.

`evaluateExpression(expression, scope, options)` is a one-shot convenience.

## Paths and scopes

Paths use dot and bracket notation (`items[0].name`, `a.0.b`). They are validated when the expression is parsed: a malformed path is `INVALID_PATH`, and the segments `__proto__`, `constructor` and `prototype` are `UNSAFE_PATH`. Lookups read own properties only, so inherited names such as `toString` resolve to nothing.

| Prefix       | Meaning                                                                                                                 |
| ------------ | ----------------------------------------------------------------------------------------------------------------------- |
| none         | The current value: the root, or the current item inside an aggregate or repeater                                        |
| `$root.x`    | The root data                                                                                                           |
| `$item`      | The current value itself, so a list of strings or numbers can be read (`$item.x` and `$item[0]` reach into it)          |
| `$as.name.x` | The current item of the enclosing repeater whose `as` is `name`; an inner alias with the same name shadows an outer one |
| `$parent.x`  | The enclosing scope; may be repeated (`$parent.$parent.x`); `$parent` alone is the enclosing current value              |
| `$props.x`   | Properties passed to a reusable component (M9)                                                                          |
| `$index`     | The current item position                                                                                               |
| `$count`     | The number of rows in scope                                                                                             |
| `$rows`      | The rows array in scope, returned without copying                                                                       |

Any other name starting with `$` is `INVALID_PATH`. Data keys that start with `$` therefore cannot be addressed by a path.

A `Scope` is `{ root, current, parent?, index?, rows?, props?, alias? }`; `rootScope(data, props?)` builds the top one. `alias` is the `as` name of the repeater that created the scope. A missing key yields `undefined` and no diagnostic. A `fallback` expression replaces only `undefined`, not `null`, `""` or `0`.

## Functions

| Group      | Functions                                                                              |
| ---------- | -------------------------------------------------------------------------------------- |
| Arithmetic | `add mul` (2 to 64 arguments), `sub div mod`, `round(value, digits?)`, `abs`, `number` |
| Comparison | `eq ne gt gte lt lte`                                                                  |
| Logic      | `and or` (short-circuit, 1 to 64), `not`, `if(condition, then, else)`, `coalesce`      |
| Presence   | `exists isEmpty contains in`                                                           |
| Text       | `concat upper lower trim length substr`                                                |
| Aggregates | `sum avg count min max` over an array, with optional per-item `of`                     |
| Formatting | `format(name, value, ...options)` through the formatter registry                       |

Rules:

- Numbers are never coerced from strings. `number` converts a decimal string explicitly.
- `round` is half away from zero and decimal-accurate (`round(1.005, 2)` is `1.01`). It is exact for any magnitude, including numbers JavaScript writes in exponent notation, and returns integers (values of 2^52 and above) unchanged.
- Truthiness: `undefined`, `null`, `false`, `0`, `""` and empty arrays are false; everything else is true. `if`, `and` and `or` evaluate only what they need.
- `eq` and `ne` use deep structural equality that ignores object key order. `contains` works on strings and arrays; `in` tests membership in an array.
- `sum` of an empty array is 0; `avg`, `min` and `max` of an empty array are `undefined`. Missing items are skipped; non-numeric items are skipped with a `TYPE_ERROR` warning. `count` counts items, or the items for which `of` is truthy.
- `min` and `max` with several arguments compare numbers; with one argument they aggregate an array.
- `exists` is true for anything but `undefined`, so `null` exists. `length` counts UTF-16 code units for strings.

## Failure handling

Every function is total: wrong types, division by zero, non-finite results, an unknown formatter or a throwing formatter produce `undefined` plus a diagnostic, never an exception. Missing data alone produces no diagnostic; the template missing-data policy (M5) decides how it is shown.

| Code                                           | Severity | When                                                                                          |
| ---------------------------------------------- | -------- | --------------------------------------------------------------------------------------------- |
| `INVALID_EXPRESSION`                           | error    | Parse: wrong shape, unexpected key, non-plain or unreadable value, non-finite literal         |
| `UNKNOWN_FUNCTION`                             | error    | Parse: the function name is not in the closed set                                             |
| `ARITY`                                        | error    | Parse: wrong argument count                                                                   |
| `INVALID_PATH`, `UNSAFE_PATH`                  | error    | Parse: malformed path, forbidden segment                                                      |
| `LIMIT_EXCEEDED`                               | error    | Parse: depth, node count or literal size; evaluation: step limit, array length, concat length |
| `TYPE_ERROR`, `DIVISION_BY_ZERO`, `NON_FINITE` | warning  | Evaluation                                                                                    |
| `UNKNOWN_FORMATTER`, `FORMATTER_FAILURE`       | warning  | Evaluation                                                                                    |

Evaluation diagnostics carry the JSON Pointer of the failing call (using the `basePath` given at parse time) and are capped by `maxDiagnostics`.

## Limits

| Limit                | Default   | Applies to                                                         |
| -------------------- | --------- | ------------------------------------------------------------------ |
| `maxExpressionDepth` | 32        | Parse                                                              |
| `maxExpressionNodes` | 2,000     | Parse                                                              |
| `maxStringLength`    | 1,000,000 | Literals and `concat` results                                      |
| `maxArrayLength`     | 1,000,000 | Arrays given to aggregates                                         |
| `maxEvaluationSteps` | 1,000,000 | One evaluation; counts every node visited, including per-item work |
| `maxDiagnostics`     | 500       | Evaluation diagnostics                                             |

When the step limit is exceeded the whole result is `undefined`; a partial aggregate is never returned.

## Formatters

A formatter is `(value, options) => string | undefined`. The registry is a `ReadonlyMap<string, Formatter>`, so lookups cannot reach inherited properties. The built-in date, number, currency, percent and boolean formatters arrive with the registry work in M6; until then hosts and tests supply their own.

## Performance

Median times on macOS (Node 24) for `round(mul(quantity, number(price)), 2)` per row: 310 ns per row over 10,000 rows and 340 ns over 100,000 rows, compared with about 7,000 ns for the proof of concept and 70 ns for the same arithmetic written directly in JavaScript. A footer `sum` with a per-item expression costs about 290 ns per row (the proof of concept: 3,100 ns). Parsing an invoice-sized expression takes about 5 microseconds. See `validation/artifacts/benchmarks/core-m3-expressions.json` and `pnpm run bench`.
