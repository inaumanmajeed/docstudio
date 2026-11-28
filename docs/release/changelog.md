# Changelog

All notable changes are recorded here. The project is unreleased; entries describe the content of each accepted phase, not published versions.

## Unreleased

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
