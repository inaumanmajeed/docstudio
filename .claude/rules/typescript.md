# TypeScript rules

- No comments of any kind, including doc comments and suppression directives. Express intent with precise names, small functions and types. Put rationale in `docs/` or an ADR.
- `strict` mode plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `verbatimModuleSyntax` are on. Do not loosen them.
- No `any`. Use `unknown` and narrow. Type assertions (`as`) are disallowed by lint; use type guards, validation or discriminated unions instead.
- Model variants as discriminated unions with a literal `type` or `kind` field. Handle them exhaustively with a `switch` and a `never` check; lint enforces `switch-exhaustiveness-check`.
- Public APIs have explicit parameter and return types. Keep public surfaces small and stable; export from each module's `index.ts` only.
- Validate untrusted input at the boundary with a runtime validator. Types alone do not protect against malformed JSON.
- Do not swallow errors. Return diagnostics (`{ code, message, path }`) for recoverable problems and throw typed errors for programmer mistakes. Never `catch {}` without handling or rethrowing.
- Functions are pure by default. Pass dependencies explicitly. No module-level mutable state.
- Prefer plain data and functions over class hierarchies. Add an abstraction only after a second real use.
- No duplicated logic. Extract only when the duplication is real.
- Use `node:` built-in imports only in `server`, scripts and tests.
- Imports use explicit `.js` extensions for relative paths (NodeNext resolution).
- Keep files focused. A file that needs a table of contents should be split.
