# Quick start

This page compiles a template with data and renders HTML. Every example in this documentation is run by the test suite against the real implementation.

## Compile and render

```ts file=quick-start

```

## What happened

1. `compile` took the template and the data. It validated the template, resolved the page configuration and bound the data. It returns `{ ok, tree, diagnostics, meta, trace }`.
2. `tree` is the **resolved document tree** (RDT): plain JSON with no bindings, conditions or repeaters left.
3. `render` turned the tree into an HTML document for the `screen` target.

`compile` and `render` never throw for any input. Problems are returned as diagnostics.

## Next steps

- Page settings, header and footer: [Setup, templates and components](article:ex-setup)
- Layout and data: [Layout, binding and validation](article:ex-layout-data)
- A PDF: [Rendering, RTL, PDF and printing](article:ex-render)
- The visual editor: [Designer, library and host](article:ex-designer-host)
