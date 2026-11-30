# Changelog

All notable changes are recorded here. The project is unreleased; entries describe the content of each accepted phase, not published versions.

## Unreleased

### 0.2.0 (breaking, not released)

- Designer: optional built-in action group with View (modal preview of the rendered document), Print (browser print dialog, no server) and Submit (`onSubmit({ template, data })`), configurable with `actions`, `onView`, `onPrint` and `onSubmit`.
- `renderDocument(template, data, options)` in `docstudio` compiles and renders in one call. `printHtml(html)` in `docstudio/pdf` prints a document through the browser and cleans up.
- Designer UI: accordion panels with shared rules, themed tooltips, a bind popover on the canvas label, a Theme drop-down (`themes` prop), range sliders for 0 to 1 fields, 5 px scrollbars, full-height JSON, Problems and Data tabs, and library panel redesign (ADR 0042 raises the designer size budget to 384,000 bytes minified).
- Library: Insert follows the chosen Header, Body or Footer target. The JSON tab accepts props and slots in component authoring mode. The component name rule is documented correctly (no dot).
- Breaking: 56 internal designer exports are removed, the `onOpenVersion` prop is removed and several `messages.library` strings change. See `docs/development/api-audit-0.2.0.md`, the upgrade guide in the documentation center and ADR 0044.
- The designer may import the browser-safe `pdf` module (ADR 0043). `renderDocument` is exported from the root entry (ADR 0045).

### Release candidate 0.1.0

- Documentation center served by the example host at `/docs`: UI architecture, user guide, developer docs and a generated API reference.
- Tables: fixed rows, per cell, row and header formatting, table templates and a quick rows and columns setup. The data source is now optional (ADR 0039).
- Designer: redesigned inspector with context aware sections, themed drop-down lists, switches, multi-selection with shared settings and alignment, consistent right-panel styling (ADR 0040 and 0041 raise the designer size budget).
- Rendering fixes: class names no longer collide between body, header and footer; page numbers are block level; header and footer fonts fall back to the same sans family as the body.
- PDF client: `fetch` is optional and defaults to the global `fetch`.
- Medical Report Studio, an external React consumer of the packed package, with a browser workflow test.
- MIT license, package metadata, release rehearsal and consumer audit (`pnpm run release:rehearse`).

### Phase 6: integration and production readiness

- Storage ports for templates, components and assets, with memory and file system adapters and one conformance suite.
- Host HTTP handler for templates, components, assets and PDF rendering, with revisions, validation, authorization hook and limits.
- Example host application with the designer, file storage and a real PDF service, configuration, health, graceful shutdown and a container file.
- Release tooling: readiness check, checklist, support policy.

### Phase 5: components and lifecycle

- Component library, pinned instances, authoring mode, publishing, dependents, upgrade, rollback and visible migrations in the designer.

### Phase 4: data and tables

- Sample data, data schema assistance, expression editing, repeaters and tables in the designer.

### Phase 3: visual designer

- React designer with canvas, toolbox, inspector, layers, history and shared renderer preview.

### Phase 2: renderer and PDF

- HTML renderer, PDF service on Chromium, PDF client, fonts, headers and footers.

### Phase 1: core engine

- Template schema, validation, migration, configuration, expressions, binding, components and compilation to the resolved document tree.
