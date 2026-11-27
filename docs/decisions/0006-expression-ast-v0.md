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
