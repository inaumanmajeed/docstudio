# DocStudio

**Design. Compose. Render.**

A declarative visual document composition and rendering engine.

DocStudio is a developer-focused document composition platform that combines visual template design, structured document schemas, dynamic data binding, expressions, reusable components, document compilation, layout processing and multi-format rendering. Templates are stored as JSON, arbitrary JSON data is merged into them, and the result is rendered through a shared pipeline to HTML, print output or PDF.

It is not exclusively a PDF generator, a hospital reporting tool, a form builder or a React component library. It stays generic and extensible: reports, invoices, receipts, certificates, forms, labels, statements, clinical documents and any other structured document are expressed as templates and extensions.

## Capabilities

- Visual template designer with a paper-sized canvas, toolbox, inspector, layers and undo/redo.
- Flow layouts (stacks, rows, grids) and fixed-position regions in the same document model.
- Data binding to arbitrary JSON with repeaters, tables, formatters and a safe declarative expression AST.
- Reusable, version-pinned composite components and a component registry for host extensions.
- Draft and immutable published template versions, with migrations between schema versions.
- HTML/CSS as the canonical output, with server-side Chromium PDF generation and browser print as a fallback.
- Right-to-left support for Arabic and Urdu alongside English.

## Architecture overview

A template and a data object are compiled by a framework-independent core into a resolved document tree. A renderer turns that tree into HTML and CSS. The designer preview and the PDF output use the same renderer, so what is previewed is what is produced.

The product is published as a single npm package, `docstudio`, with internal modules exposed as subpath exports.

| Entry point          | Responsibility                                                                            |
| -------------------- | ----------------------------------------------------------------------------------------- |
| `docstudio/core`     | Template schema, validation, migrations, configuration, binding, expressions, compilation |
| `docstudio/render`   | Resolved tree to HTML and CSS                                                             |
| `docstudio/designer` | React visual editor                                                                       |
| `docstudio/pdf`      | Browser-safe PDF client surface                                                           |
| `docstudio/server`   | Node-only PDF service built on Playwright and Chromium                                    |
| `docstudio`          | Lightweight root entry: core and render                                                   |

## Current status

Phases 0 to 5 are accepted: the core engine, the HTML renderer and PDF service, the visual designer, dynamic data and tables, and reusable components with a template lifecycle. Phase 6 (integration and production readiness) adds storage ports and adapters, a host HTTP handler, an example host application and release preparation. Nothing has been released or published; the package is private and the license is not chosen. Work proceeds in phases on dedicated branches, and the `main` branch holds only the build that will be published.

Start with `docs/guides/getting-started.md`. Release steps and open decisions: `docs/release/checklist.md`.

## Roadmap

| Phase | Scope                                            | State               |
| ----- | ------------------------------------------------ | ------------------- |
| 0     | Technical validation of the riskiest assumptions | Accepted            |
| 1     | Core engine                                      | Accepted            |
| 2     | HTML renderer and PDF output                     | Accepted            |
| 3     | Visual designer                                  | Accepted            |
| 4     | Dynamic data and tables                          | Accepted            |
| 5     | Reusable components and template lifecycle       | Accepted            |
| 6     | Integration and production readiness             | Awaiting acceptance |

## Development philosophy

- Validate risky assumptions with evidence before building on them.
- Keep the core generic and free of domain-specific behaviour.
- Treat templates and data as untrusted input.
- Make small, reviewed changes that pass automated checks.
