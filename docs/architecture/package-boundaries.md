# Module boundaries

All modules live under `src/` and are published together as the single package `document-studio`. The separation is a development and build-time discipline that keeps each entry point light.

| Module     | Entry point                | Responsibility                                                                                                                | May import              |
| ---------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| `core`     | `document-studio/core`     | Schema, validation, migration, configuration, binding, expressions, registry contracts, composite expansion, compilation, RDT | nothing                 |
| `render`   | `document-studio/render`   | RDT to HTML and CSS, page CSS, header and footer markup, font-face emission                                                   | `core`                  |
| `designer` | `document-studio/designer` | React editor: canvas, toolbox, inspector, layers, history, preview                                                            | `core`, `render`        |
| `pdf`      | `document-studio/pdf`      | Browser-safe client surface for requesting PDFs                                                                               | `core`                  |
| `server`   | `document-studio/server`   | Node-only PDF service with queue and limits                                                                                   | `core`, `render`, `pdf` |
| root       | `document-studio`          | Lightweight root entry                                                                                                        | `core`, `render`        |

## Rules

- `core`, `render`, `pdf` and the root entry must not import React, Playwright, Puppeteer or Node built-ins. They run in browsers, workers and Node.
- `designer` may import React but not Playwright or Node built-ins.
- `server` may import Node built-ins and Playwright but not React.
- Cross-module imports use relative paths to the target module's `index` only. Deep imports and imports through the package name are rejected.
- The direction table is acyclic.
- No domain-specific code in `core`, `render` or `designer`.

Enforcement: `scripts/policy/boundary-rules.ts`, run by `pnpm run policy` locally and in the `verify / policy` check.
