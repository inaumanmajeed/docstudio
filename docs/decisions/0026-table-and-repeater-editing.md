# 0026: Table and repeater editing

Status: accepted for Phase 4.

## Context

Tables and repeaters are data nodes. The renderer gives a table an id but no ids to headers or cells. Large sources make a full render on every edit slow.

## Decision

- Column, cell and footer edits are pure operations that produce the new `columns` or `footer` value and are applied through the existing `set` command. No new command kinds are added; patch pairs, coalescing and the validity gate come from Phase 3.
- Column ids are generated unique within the table. Moving or removing a column keeps the other ids.
- A rendered header or body cell maps to a column by position: the n-th cell belongs to the n-th visible column, where visibility is evaluated with the core binder over the rows scope, as the compiler does. This is proven against the renderer output of every reference table and of a table with a hidden column, so no renderer change is made. Footer cells carry spans and select the table.
- The canvas compiles a preview copy of the sample data in which every collection is capped at a configurable number of rows (default 50). The cap is shown in the UI. Expression previews, warnings and path suggestions use the full sample.
- An empty region of a repeater is a separate list with its own drop rules and its own scope, which is the enclosing scope.

## Consequences

- The command set stays small and stable.
- A column selected on the canvas is identified by table id and column id; the overlay is the header cell.
- A table with more rows than the cap shows the first rows only on the canvas, clearly labelled.
