# 0020: Editor state and command model

Status: accepted

## Context

The designer edits a template that is plain JSON. History must be exact, cheap and independent of the user interface. Every edit must leave the template valid or be refused.

## Decision

- The editor core in `src/designer` has no React and no DOM. It holds an immutable JSON document, a node index, a selection of node ids and a bounded linear history.
- Edits are command objects (`insert`, `insertType`, `delete`, `duplicate`, `move`, `set`, `wrap`, `unwrap`, `replaceDocument`, `batch`). A command is planned against a working copy and yields a list of RFC 6902 operations (`add`, `remove`, `replace`). The inverse patch is produced while the forward patch is applied, so undo is exact by construction.
- Operations are applied with structural sharing and never mutate their input. Pointer segments `__proto__`, `constructor` and `prototype` are refused.
- After planning, the result is validated with `validateTemplate`. A valid template must stay valid. An already invalid template may only keep or reduce its error count. A refused command changes nothing and reports the diagnostics.
- Nodes are addressed by id, not by position, so commands survive earlier edits. Containers are addressed by a `ContainerRef` (body, header, footer, node children or empty, component slot).
- Children of a `fixed` node receive a default frame on entry and lose it on exit.
- History entries store forward and inverse patches and the selection before and after. Entries with the same coalesce key within a time window merge into one step. An entry that was saved is never merged into. Depth is bounded (default 200) and a command is bounded to 50,000 operations.
- A dirty flag compares the head entry with the saved marker, so undoing back to the saved state is clean.

## Consequences

Commands, history and patches are testable in plain Node with seeded property tests. The user interface is a thin binding. Validating after every command costs one validation per edit; large templates are measured in the quality milestone.
