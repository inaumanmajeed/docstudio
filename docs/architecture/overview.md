# Architecture overview

Document Studio turns a JSON template and arbitrary JSON data into a document. The system is domain-agnostic: it understands documents, pages, layout, sections, components, text, tables, images, data, bindings, conditions, styles, repeating data, formatting, pagination and output. It has no notion of invoices, patients or orders.

## Pipeline

```
Template JSON + Config + Data (any JSON)
        |
        v
  migrate -> validate -> resolve config -> expand components -> bind and evaluate
        |
        v
  Resolved Document Tree (RDT): plain JSON, no bindings, conditions or repeaters
        |
        v
  render: RDT -> HTML + CSS   (targets: screen, print, pdf)
        |
        +--> browser preview (designer, host application)
        +--> browser print (fallback)
        +--> server: Playwright + Chromium -> PDF
```

The designer preview and the PDF output share the same renderer. Differences are limited to pagination, headers and footers, and print-only behaviour, and are labelled in the UI.

## Key decisions

- The RDT is the only contract between compilation and output. Compilation stays pure and testable, and additional output adapters remain possible.
- Flow layout is the default. Absolute positioning exists only inside fixed regions.
- One declarative expression AST serves conditions, computed values, aggregates and conditional styles. No JavaScript is evaluated.
- Pagination is delegated to Chromium. We do not build a layout engine. Phase 0 tests whether this is sufficient.
- Templates are versioned. Published versions are immutable. Reusable components are referenced by pinned version.
- Hosts integrate through interfaces: storage, assets, data schema, formatters and custom components.
- The product ships as one npm package with subpath exports (see `packaging.md`).

Related documents: `package-boundaries.md`, `packaging.md`, `rendering-pipeline.md`, `security.md`, and the decisions in `../decisions/`.
