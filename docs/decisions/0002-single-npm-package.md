# 0002: One npm package with subpath exports

Status: accepted

## Context

The product must be installed with one command and versioned once. Earlier planning assumed four workspace packages. Internal modularity is still valuable: the core must stay light, the designer needs React, and the PDF service needs Node and Playwright.

## Decision

- Publish one package, `document-studio`. Internal modules are folders under `src/` exposed as subpath exports: `.`, `./core`, `./render`, `./designer`, `./pdf`, `./server`.
- `pdf-service` becomes `server`. A browser-safe `pdf` client surface is added so that browser code can request PDFs without touching Playwright.
- ESM only, `sideEffects: false`, unbundled `tsc` output so consumers' bundlers tree-shake.
- No runtime dependencies. React, React DOM and Playwright are optional peers.
- `./server` has a `node` target and a `null` default, so non-Node resolution fails instead of bundling server code.
- Module boundaries are enforced by policy checks. Packaging behaviour is enforced by `pnpm run package:check`.
- The manifest stays `private` until an authorized release.

## Consequences

One install and one version for consumers. Boundary discipline replaces the isolation that separate packages would have provided, so it is checked automatically. The `null` default means test environments that resolve with the `browser` condition cannot import `document-studio/server`; this is intended.
