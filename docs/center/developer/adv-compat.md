# Migration and compatibility

## Versions in play

| Version             | Current value            | Meaning                                    |
| ------------------- | ------------------------ | ------------------------------------------ |
| Package             | 0.0.0                    | The npm package version. Not released yet  |
| Template schema     | 1.0.0                    | The `schemaVersion` every template carries |
| Resolved tree       | 1                        | The contract between compile and render    |
| Reusable components | `name@major.minor.patch` | Pinned in each template                    |

## Reading old templates

`compile` and the designer run migrations on read. A migration declares `from` and `to` versions and a pure function. `createMigrationRegistry` holds them and `migrate` applies the chain. Gaps, a newer major version and failed migrations are reported as diagnostics and never crash.

In the designer, a migrated template is read only until the author accepts the result, and it is never saved automatically.

## Published components

A published component version is immutable and identified by name, version and content hash. Documents pin versions, so publishing a new version never changes existing documents. Moving to a new version is an explicit, undoable step with an impact preview.

## Schema changes

Template schema changes need a recorded decision and a migration for stored templates. Unknown properties are errors, so a template written for a newer schema is reported instead of silently misread.

## Resolved tree

Output adapters depend only on the resolved tree. Its version changes only when the contract changes.

See [Migrations](article:ref-migrations) and [Reusable components](article:ref-composites).
