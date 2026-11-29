# Getting started

Install with `npm install docstudio` once version 0.1.0 is published. Until then these steps describe the package as it is built from this repository (`pnpm run medical:setup` packs and installs it into a consumer project).

## Compile and render a document

```ts
import { compile, render } from 'docstudio';

const template = {
  schemaVersion: '1.0.0',
  body: [{ id: 'greeting', type: 'text', content: ['Hello ', { path: 'name' }] }],
};

const compiled = compile({ template, data: { name: 'Ada' } });
if (compiled.tree !== undefined) {
  const { html } = render(compiled.tree, { target: 'screen' });
}
```

`compile` never throws; problems are diagnostics. The tree is plain JSON. `render` returns `{ html, diagnostics, pdf }`. Reference: `docs/reference/api.md`, `docs/reference/rdt-and-compile.md`.

## Embed the designer

```tsx
import { Designer, createEditor } from 'docstudio/designer';
import { createDefaultRegistry } from 'docstudio/core';

const registry = createDefaultRegistry();
const editor = createEditor({ template: stored, registry });

<Designer editor={editor} registry={registry} sampleData={sample} library={library} />;
```

React 18 or later and `@dnd-kit/core` are peer dependencies. Reference: `docs/reference/designer.md`.

## Produce a PDF

Run the service on a Node host with Playwright and Chromium installed:

```ts
import { createPdfService, launchPlaywright } from 'docstudio/server';

const service = createPdfService({ launchBrowser: () => launchPlaywright() });
const result = await service.render({ rdt: compiled.tree });
```

Browser code requests PDFs through `createPdfClient` from `docstudio/pdf`. Reference: `docs/reference/pdf.md` and `docs/reference/server.md`.

## Persist templates, components and assets

Use `createFileStorage` or `createMemoryStorage`, or implement the three ports for your database, and mount `createHostHandler` behind your authentication. The complete working example is `examples/host`, started with `pnpm run host`. Reference: `docs/reference/host.md` and `docs/reference/deployment.md`.

## Where to read next

- Template schema: `docs/reference/template-schema.md`
- Expressions and data binding: `docs/reference/expressions.md`, `docs/reference/binding.md`
- Components and versions: `docs/reference/registry.md`, `docs/reference/migrations.md`
- Security model: `docs/architecture/security.md`
