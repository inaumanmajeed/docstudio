# 0039 Table fixed rows and formatting

## Status

Accepted by the owner in the working session of 2026-11-29 (requested feature).

## Context

Tables could only show rows from a data source, with one style per column. Authors need to type rows into a table, format a header, a row or a single cell, and start from ready made table looks.

## Decision

Extend the table node with optional properties only: `rows` (fixed body rows), `headerStyle`, `columns[].headerStyle`, `style` on footer and fixed rows and cells, `span` on fixed cells, and make `source` optional. The resolved tree gains the matching optional fields and its version does not change. Table templates and the rows and columns quick setup are designer features that write ordinary template properties, so no new node type is introduced.

## Consequences

- Existing templates, resolved trees and golden outputs are unchanged.
- A template that uses the new properties is rejected by an older validator because unknown properties are errors.
- The designer entry grows, see ADR 0040.
