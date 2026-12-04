# 0047 Current item and repeater alias paths

## Status

Accepted for phase 7. Extends the path syntax of ADR 0007 and later expression work. No change to the template schema.

## Context

Two gaps were measured in phase 7 (`validation/phase-7/s3-emr-document`, flaw register F-05 and F-10).

- A path could reach the current item only through its members, so a repeater or table over a list of plain values (strings, numbers) rendered `-` for every row. Data had to be reshaped into objects first.
- The repeater property `as` was accepted by the schema, shown in the designer as "Item name" and then ignored. Nested repeaters reached outer items only through a fragile `$parent.$parent` chain that changes when a repeater is added or removed.

## Decision

Two additive path forms:

- `$item` is the current value itself, and `$item.name` or `$item[0]` reaches into it. It is the explicit form of the unprefixed path and is also valid after `$parent`.
- `$as.<name>` and `$as.<name>.field` read the current item of the nearest enclosing repeater whose `as` is `<name>`. An inner repeater with the same alias shadows an outer one. The alias namespace is separate from the reserved scope names, so a template author can never collide with a present or future `$` prefix. An alias path cannot follow `$parent`.

Validation: a `$as.<name>` path with no enclosing repeater that declares `<name>` is `SCOPE_VIOLATION`. The `empty` block of a repeater, siblings and the repeater's own `source` are outside the alias. A component body does not see the aliases of its caller; slot content, which is written in the caller, does.

Implementation: `Scope` gains an optional `alias`; the item cursor and `enterItem` take it; the evaluator walks the scope chain to find it. Binding checks against a data schema and the designer path suggestions follow the same chain.

## Consequences

- No schema change and no version bump: `as` already exists and previously had no effect. A template that never used `$item` or `$as` behaves exactly as before.
- `$as.x` was previously `INVALID_PATH`; it is now valid syntax. A misspelled prefix such as `$idnex` is still `INVALID_PATH`.
- Scope literals in the code base carry the alias field; the generated API reference lists the additive changes to `Scope`, `PathNode` and `enterItem`.
