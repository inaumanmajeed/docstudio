# 0015: Slot node and component expansion

Status: accepted

## Context

Reusable components need named slots: places where the caller's content appears inside the component. Schema v1 had a `component` node with `slots` on the caller side but nothing on the component side to say where slot content goes, and no existing node can carry a slot name without becoming ambiguous. The schema is not yet published, so adding a node type is a schema change within Phase 1 and needs this record.

## Decision

- Add a `slot` node type: `{ id, type: 'slot', slot: <identifier> }`. It is valid only in component templates; a host template using it fails semantic validation.
- Expansion produces two scope markers instead of inlining silently: `componentScope` (carries the pinned ref and the raw props) and `slotContent` (carries the caller's nodes). Compile uses them to switch `$props` scope: a component body sees its own props, slot content sees the caller's.
- Props are evaluated by compile, in the caller's scope, not by expansion. Substituting prop expressions into the body would break scope-relative paths such as `$parent` and `$index`.
- Components must be pinned to exact versions. There are no ranges and no latest.
- Component templates are migrated and validated like any template, once per expansion, with `$props` and slots allowed.
- Expanded node ids are prefixed with the instance path so ids remain unique; every node records its origin.
- The component store is a synchronous port. Failures are diagnostics.
- Lock records use the canonical hash of the migrated component, independent of key order.
- The schema version stays 1.0.0 because it has not been published or released; once it is, any further node type is a version bump with a migration.

## Consequences

- Component authors can place content precisely and can use several slots.
- Compile (M10) must implement the two scope switches; this is covered by its criteria.
- The expanded tree is a compile input, not part of the public RDT contract, so the markers do not leak into render adapters.
