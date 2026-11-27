# 0006: Declarative expression AST

Status: accepted

## Context

Gate G6 built and tested a proof of concept. Specification: `docs/validation/g6-expression-ast.md`. Implementation: `validation/g6-expressions/engine.ts` with 33 tests, including property-based tests.

## Decision

- One declarative AST (literal, path with fallback, call with optional per-item expression) serves text, conditions, computed values, aggregates and conditional styles.
- A parse step validates every untrusted expression: shape, known function, arity, depth, node count and string length.
- All functions are total. Failures produce `undefined` plus a diagnostic. A limit abort returns `undefined` for the whole result.
- Paths read own properties only and reject prototype segments.
- No numeric coercion from strings; the explicit `number` function converts.
- A textual syntax is deferred and would compile to this AST.

## Consequences

Phase 1 promotes the design into `src/core` with the same tests as a starting point. The validation code is not imported by the package. Floating point money relies on decimal-safe `round` at presentation points; a decimal type is a later extension.

## Update from M3

The design was promoted into `src/core/expr` with these refinements, all recorded in `docs/reference/expressions.md`:

- Expressions are parsed and compiled once (`parseExpression`), with paths pre-parsed into segments, and evaluated many times through a reusable evaluator. Path errors are now parse-time diagnostics. Diagnostics carry JSON Pointer paths.
- The formatter registry is a `Map`, deep equality is iterative, and `$rows` is returned without copying. These and the reused scopes make per-row evaluation about 20 times faster than the proof of concept.
- `$props` and `$count` scopes were added. Unknown `$`-prefixed names are rejected.
- A throwing formatter becomes a `FORMATTER_FAILURE` warning.
- A latent defect in the proof of concept's `round` was found by comparing a fast path against the exact method: numbers that JavaScript prints in exponent notation (for example `5.00001e-11` or `1e21`) produced `NaN`, which collapsed to 0. The exact method now shifts the decimal point through `toExponential`, and integers at or above 2^52 are returned unchanged.
