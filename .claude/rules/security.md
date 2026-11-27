# Security rules

Templates, data, assets and rich text are untrusted input.

- Never use `eval`, `new Function`, dynamic `import()` of template-supplied strings, or any construct that executes template content. Lint and `pnpm run policy` reject these.
- Expressions are an AST with a closed function set. Functions are total: invalid input yields `undefined` plus a diagnostic, never an exception. Enforce limits on depth, node count, array length and total work.
- Paths: reject `__proto__`, `constructor` and `prototype` segments. Never write to objects using template-supplied keys. Use `Object.hasOwn` for lookups.
- HTML: escape all text and attribute values by default. Never emit raw HTML. Rich text is a JSON node schema, not HTML.
- CSS: serialize only whitelisted properties with validated values (colors, lengths, enums, registered fonts). No `url()`, no `expression`, no free-form style strings.
- URLs and assets: templates reference assets by identifier. A host resolver maps identifiers to bytes or allowlisted `https` URLs. No other network access. Prevent SSRF; block private address ranges for any remote fetch.
- SVG is rendered through `<img>` or sanitized. Never inline unsanitized SVG.
- PDF service: restrictive Content Security Policy, request interception that allows only `data:` and resolved assets, non-root execution, per-job timeout, concurrency and queue limits, no files written to disk, no payloads in logs.
- Logs: never log document data or template contents by default. Log job identifiers, sizes and timings.
- Custom host components are trusted code and run in the host trust domain. Document that boundary.
- Do not commit secrets. `pnpm run policy` scans for common key formats.
- Resource limits are part of the contract: maximum template size, node count, repeater expansion, image size, composite nesting depth, compile time.
