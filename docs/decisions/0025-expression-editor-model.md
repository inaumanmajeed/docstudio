# 0025: Expression editor model

Status: accepted for Phase 4.

## Context

Expressions are a closed AST with a closed function set and no textual language (ADR 0006). Authors should build them without writing JSON. The function table exports arity only.

## Decision

- The editor is structural: literal, path with optional fallback, call with arguments and an optional per item part. There is no formula text and no parsing of typed formulas.
- All edits are pure operations on the expression value addressed by a position (`args` index, `of`, `fallback`). Each returns the new expression or a refusal, never mutates its input, and is validated with `parseExpression` before it is returned, so the editor cannot hold an expression the evaluator rejects structurally.
- The designer owns function descriptors (group, label, help) for every function, enforced by a type that requires all names. Arity comes from `EXPRESSION_FUNCTIONS`. Per item parts are offered only for `sum`, `avg`, `count`, `min` and `max`.
- Preview uses the core binder and evaluator with the scope of the node and the active missing-data policy. It shows the value, its type, the binding state and the diagnostics.
- The committed value goes through the Phase 3 `set` command, so history, coalescing and the validity gate apply.

## Consequences

- A new core function fails the type check until it is described.
- Typing a formula is not possible by design; the JSON tab remains for experts.
- Preview and output cannot disagree because both use the core evaluation code.
