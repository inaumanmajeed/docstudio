# 0016: RDT shape and compile semantics

Status: accepted

## Context

The RDT is the single contract between compilation and output adapters. It must be plain JSON, complete enough that a renderer needs nothing from the template or the data, and stable enough to hash, cache, snapshot and send to a worker.

## Decision

- The RDT is a discriminated union on `kind` with a version field. It has no references back to the template: bindings, expressions, conditions, repeaters, components and slots are all resolved away.
- Each node carries its full effective style, with tokens and conditions already resolved, so a renderer never consults the cascade. Styles are shared by reference between nodes with the same resolution.
- Text keeps `bound` markers per run. Isolation of bound values in bidirectional text is the renderer's job, but only the compiler knows which text came from data.
- Repeaters and slots are flattened into their parent. A component call becomes a `stack` that keeps the call's own layout properties.
- Table rows and cells are data, not nodes. A 5,000 row table is one node with 5,000 row records; this keeps trees small and gives the renderer a native table to paginate.
- Layout is not computed in core. Dimensions that depend on content are the renderer's concern, consistent with the decision to rely on Chromium for pagination.
- Compile returns a tree even when errors occurred after validation (for example under the `error` policy); `ok` tells the caller whether to trust it. Earlier stages fail hard because there is nothing sound to build on.
- Props are expressions evaluated in the caller's scope; slot content runs in the caller's scope with the caller's props.
- Output size is bounded by one limit counting nodes and cells.

## Consequences

- Renderers, the designer canvas and tests all consume one structure.
- The RDT can grow with additive kinds in the same `rdtVersion`; changing existing fields bumps `rdtVersion`.
- Sharing style objects keeps memory low but means consumers must treat nodes as immutable.
