# 0044 Trim the designer public API for 0.2.0

## Status

Approved by the owner on 2026-11-30, including the audited removals and the migration documentation.

## Context

`docstudio/designer` exported 163 names in 0.1.0, published on 2026-11-29. Many were implementation helpers of the canvas (drop resolution, frame math, field metadata, table column mapping) that the designer imports from its own files and that nothing else used. A public export is a promise, so unused internals make every refactor a possible breaking change. No consumer outside this repository is known.

## Decision

Classify every export (see `docs/development/api-audit-0.2.0.md`) and remove the 56 that are internal implementation details or were exposed by accident. Keep the documented or used advanced exports: headless editing, expression editing, data context, library, publishing, upgrade and migration helpers. The designer, the documentation tests and the examples keep working through direct imports of the module files. Remove the `onOpenVersion` prop together with the library View control, and the library message strings that only they used. Release the removal as 0.2.0 with the migration table in the audit and in the documentation center.

## Consequences

The designer public surface drops from 163 to 107 retained names, which is 111 with the four new action types. Applications that used a removed name must follow the migration table. Later removals of advanced exports need a new decision.
