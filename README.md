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
| `docstudio/pdf`      | Browser-safe PDF client and browser printing (`printHtml`)                                |
| `docstudio/server`   | Node-only PDF service built on Playwright and Chromium                                    |
| `docstudio`          | Lightweight root entry: core, render and `renderDocument`                                 |

## Install

```bash
npm install docstudio
```

Requirements:

- Node 20.19 or later, ESM only.
- `docstudio/designer` needs `react` and `react-dom` 18 or later and `@dnd-kit/core` 6.3.1 or later (peer dependencies).
- `docstudio/server` needs `playwright` 1.50 or later and a Chromium installed with `npx playwright install chromium` (peer dependency).
- The package has one runtime dependency, `@cfworker/json-schema`, and runs no install scripts.

## Quick start

```ts
import { compile } from 'docstudio/core';
import { render } from 'docstudio/render';

const template = {
  schemaVersion: '1.0.0',
  body: [{ id: 'hello', type: 'text', content: ['Hello ', { path: 'name' }] }],
};

const compiled = compile({ template, data: { name: 'Ada' } });
if (compiled.tree === undefined) throw new Error(JSON.stringify(compiled.diagnostics));
const { html } = render(compiled.tree, { target: 'screen' });
```

In one call, with the compile step included:

```ts
import { renderDocument } from 'docstudio';

const result = renderDocument(template, { name: 'Ada' }, { target: 'print' });
if (!result.ok) throw new Error(result.diagnostics.map((item) => item.message).join('; '));
```

Add the designer with built-in View, Print and Submit actions. They work in the browser and need no server:

```tsx
import { Designer } from 'docstudio/designer';

<Designer onSubmit={({ template, data }) => save(template, data)} />;
```

To print a rendered document from any browser code, use `printHtml(result.html)` from `docstudio/pdf`.

For PDF output, send the compiled tree to a service built with `createPdfService` from `docstudio/server`, or request it from a browser with `createPdfClient` from `docstudio/pdf`. Register the fonts your template uses with the service.

## Documentation

The documentation center (UI architecture, user guide, developer docs and a generated API reference) lives in the repository under `docs/center` and is served by the example host at `/docs`. See the repository for the full guides.

## Status

Version 0.2.0 adds the built-in designer actions, `renderDocument` and `printHtml`, and removes internal designer exports (see the upgrade guide in the documentation center). The template schema version is 1.0.0. Browser support for the designer is Chromium; Firefox and WebKit are partially tested. See the support policy in the repository.

## License

MIT. Copyright (c) 2026 Nauman Majeed.
