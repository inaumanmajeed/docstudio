# 0014: Migration model

Status: accepted

## Context

Templates are stored JSON and outlive engine versions. Published template versions are immutable, so upgrades must happen on read, never by rewriting stored data. Migrations are code supplied by the engine or a host.

## Decision

- Migrations form a chain keyed by exact source version. Each step goes to a strictly higher version, and `migrate` follows steps until it reaches the supported version, never past it.
- `migrate` works on a copy and never mutates its input. The engine, not the migration, stamps the new `schemaVersion`.
- A future major version is rejected. A newer minor or patch of the same major is accepted with a warning, and structural validation then decides, because the schema is closed to unknown properties.
- A missing path is an error (`MIGRATION_GAP`), never a silent pass-through, so a version bump always needs an explicit, possibly identity, migration.
- A failing or non-JSON migration yields `MIGRATION_FAILED` without echoing the thrown message, which could contain document data.
- Input, intermediate and output values are bounded by the JSON limits and cloned iteratively.
- Version parsing is strict three-part numeric semver without prerelease tags.
- The default chain is empty because schema 1.0.0 is the first version. No synthetic migration is shipped to avoid implying a prior schema that never existed.

## Consequences

- Stored templates are upgraded consistently and reproducibly, and the result can be hashed and cached.
- Every schema change must ship a migration with a fixture, or an explicit identity migration, plus an ADR.
- Hosts can add their own migrations to the same registry, running in their trust domain.
