# 0028: Component library port, versions and immutability

Status: accepted for Phase 5.

## Context

Components are templates stored under pinned `name@major.minor.patch` references (ADR 0015). Published versions are immutable (ADR 0009). The designer needs a library to browse and publish to, and storage belongs to the host (Phase 6).

## Decision

- The designer talks to a `ComponentLibrary` port: `list`, `get` and `publish`, all synchronous. A host backs it with a preloaded cache and reports asynchronous results by replacing the library value.
- `createMemoryLibrary` is a reference implementation for tests and examples. It stores deep frozen copies, refuses a second publish of the same version and never changes or removes a version.
- Version helpers use the core version parser. A bump is major, minor or patch; the first version is `1.0.0`.
- `planPublish` checks, in order: name and notes, validity as a component (props and slots allowed), that every dependency is pinned and present in the library, that the component would not depend on itself directly or through others, and that the content differs from the latest version. It returns the next version, hash and dependencies, or a refusal with a reason.
- The content hash is the core canonical hash of the template.

## Consequences

- A rollback is a re-pin of references, never a removal of a version.
- Hosts decide who may publish and where versions are stored; the designer only enforces the rules above.
- Large libraries must be preloaded by the host; the designer is bounded by the library size it is given.
