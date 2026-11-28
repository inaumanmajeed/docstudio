# 0031: Migrations in the designer

Status: accepted for Phase 5.

## Context

Stored templates declare `schemaVersion` and are upgraded on read by `migrate` with a registry (ADR 0014). The shipped chain is empty; hosts and later schema versions supply migrations.

## Decision

- When the designer receives a template whose version is older than the supported one, it runs `migrate` with the host registry before creating the editor.
- It shows a banner with the steps applied and the diagnostics. The author accepts the migrated document, which becomes the editor state, or keeps the original, which opens read-only and unmodified.
- A gap, an unsupported newer version or a failed migration is reported with the core diagnostic and opens the original read-only; nothing crashes.
- Accepting is one undoable step when the editor already exists, and the migrated document is never saved by the designer; the host decides when to store it.

## Consequences

- Published versions stay immutable; migration happens on read.
- Hosts can test migrations with the same flow they use in production.
