# Document Studio

Document Studio is a generic visual designer and rendering engine for document and report templates.

Users design templates visually, the templates are stored as JSON, and a rendering pipeline combines a template with arbitrary JSON data to produce a finished document as HTML, print output, or PDF. The project is not tied to any one domain. Reports, invoices, receipts, certificates, forms, labels, statements and clinical documents are all expected to be expressed as templates.

## Capabilities (planned)

- Visual template designer with a paper-sized canvas, toolbox, inspector, layers and undo/redo.
- Flow layouts (stacks, rows, grids) and fixed-position regions in the same document model.
- Data binding to arbitrary JSON with repeaters, tables, formatters and a safe declarative expression AST.
- Reusable, version-pinned composite components and a component registry for host extensions.
- Draft and immutable published template versions, with migrations between schema versions.
- HTML/CSS as the canonical output, with server-side Chromium PDF generation and browser print as a fallback.
- Right-to-left support for Arabic and Urdu alongside English.

## Architecture overview

A template and a data object are compiled by a framework-independent core into a resolved document tree. A renderer turns that tree into HTML and CSS. The designer preview and the PDF output use the same renderer, so what is previewed is what is produced.

| Package | Responsibility |
| --- | --- |
| `core` | Template schema, validation, migrations, configuration, binding, expressions, compilation |
| `render` | Resolved tree to HTML and CSS |
| `designer` | React visual editor |
| `pdf-service` | Isolated server-side PDF generation |

## Current status

The repository is in its initial state. No application code has been released. Work proceeds in phases on dedicated branches and is delivered to `main` through reviewed pull requests.

## Roadmap

| Phase | Scope |
| --- | --- |
| 0 | Technical validation of pagination, right-to-left text, headers and footers, preview parity, fixed layout, expressions, dependencies and designer build-versus-adopt |
| 1 | Core engine |
| 2 | HTML renderer and PDF output |
| 3 | Visual designer |
| 4 | Dynamic data and tables |
| 5 | Reusable components and template lifecycle |
| 6 | Integration and production readiness |

## Development philosophy

- Validate risky assumptions with evidence before building on them.
- Keep the core generic and free of domain-specific behaviour.
- Treat templates and data as untrusted input.
- Make small, reviewed changes that pass automated checks.
