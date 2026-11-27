# G6: expression AST specification (proof of concept)

Superseded by `docs/reference/expressions.md` since M3. This record is kept as the Phase 0 evidence; its `round` has a defect for numbers printed in exponent notation that the promoted engine fixes.

Implementation: `validation/g6-expressions/engine.ts`. Tests: `validation/g6-expressions/engine.test.ts` (33 tests, including property-based tests). This is Phase 0 validation code. Phase 1 promotes the design into `src/core`.

## Shape

An expression is a literal, a path, or a call.

```
Expr  := null | boolean | number | string
       | { "path": string, "fallback"?: Expr }
       | { "fn": name, "args": Expr[], "of"?: Expr }
```

Literals are bare JSON. Objects must have exactly a `path` key (plus optional `fallback`) or an `fn` key (plus `args` and optional `of`). Any other key is rejected at parse time. Arrays and objects are never literals.

## Scopes and paths

Paths use dot and bracket notation (`items[0].name`). An unprefixed path resolves against the current scope: the root, or the current item inside an aggregate or repeater. Prefixes select other scopes: `$root.x`, `$parent.x` (repeatable), `$index`, `$count`, `$rows` (the source rows of a table footer or aggregate).

Resolution reads own properties only. The segments `__proto__`, `constructor` and `prototype` are rejected with `UNSAFE_PATH`. A malformed path yields `INVALID_PATH`. A missing key yields `undefined`, never an error.

## Functions

| Group      | Functions                                                                         |
| ---------- | --------------------------------------------------------------------------------- |
| Arithmetic | `add mul` (2 to 64 args), `sub div mod`, `round(value, digits?)`, `abs`, `number` |
| Comparison | `eq ne gt gte lt lte`                                                             |
| Logic      | `and or not` (short-circuit), `if(cond, then, else)`, `coalesce`                  |
| Presence   | `exists isEmpty contains in`                                                      |
| Text       | `concat upper lower trim length substr`                                           |
| Aggregates | `sum avg count min max` over an array, with optional `of` evaluated per item      |
| Formatting | `format(name, value, ...options)` through a host formatter registry               |

Rules:

- Numbers are not coerced from strings. Numeric strings go through the explicit `number` function.
- `round` is half away from zero and decimal-accurate (`round(1.005, 2)` is `1.01`).
- Truthiness: `undefined`, `null`, `false`, `0`, `""` and empty arrays are false; everything else is true.
- `sum` of an empty array is `0`; `avg`, `min` and `max` of an empty array are `undefined`. Missing items are skipped; non-numeric items are skipped with a `TYPE_ERROR` diagnostic.
- Every function is total. Wrong types, division by zero and non-finite results produce `undefined` plus a diagnostic (`TYPE_ERROR`, `DIVISION_BY_ZERO`, `NON_FINITE`). Nothing throws.
- Unknown functions and formatter names are rejected (`UNKNOWN_FUNCTION`, `UNKNOWN_FORMATTER`). Lookup uses own-property checks, so names such as `constructor` are not resolvable.

## Limits

| Limit                       | Default |
| --------------------------- | ------- |
| Nesting depth               | 32      |
| Node count                  | 2000    |
| Array length for aggregates | 100000  |
| String length               | 100000  |
| Evaluation steps            | 1000000 |

Exceeding a limit yields a `LIMIT_EXCEEDED` diagnostic. When the step limit aborts an evaluation, the whole result is `undefined`; partial aggregates are never returned (a defect found and fixed during G6).

## Diagnostics

`{ code, message }` with codes `INVALID_EXPRESSION`, `UNKNOWN_FUNCTION`, `ARITY`, `LIMIT_EXCEEDED`, `TYPE_ERROR`, `DIVISION_BY_ZERO`, `NON_FINITE`, `UNSAFE_PATH`, `INVALID_PATH`, `UNKNOWN_FORMATTER`. Missing data alone produces no diagnostic; the template-level missing-data policy decides how it is shown.

## Invoice fixture

`validation/g6-expressions/invoice.fixture.json` covers line totals with a string price converted through `number`, a missing price skipped by aggregates, a subtotal via `sum` with `of`, tax and total with `round`, currency formatting through a registry, a footer aggregate over `$rows`, a conditional style and a conditional section hidden by `isEmpty`.

## Findings

- The AST is sufficient for invoice-style calculations without a textual language.
- The parse step must run on every untrusted template. It is the single place that enforces shape, arity and size.
- Money uses IEEE doubles with decimal-safe `round` at presentation points. A decimal type remains a later extension.
- A textual expression syntax can be added later as a parser that emits this AST.
