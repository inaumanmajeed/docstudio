# 0032: Storage ports and adapters

Status: accepted for Phase 6.

## Context

Hosts integrate through interfaces, never mandatory dependencies (architecture rules). A host needs to persist templates, published components and assets. The designer already takes a synchronous library view and a catalog; the server needs asynchronous ports behind them.

## Decision

- Three small asynchronous ports live in `docstudio/server` (Node only): `TemplateStore`, `ComponentStorage` and `AssetStore`, grouped as `Storage`. Every method returns a result object with a stable error code; adapters never throw for caller errors.
- Templates carry a revision. A save passes the revision the caller read, `0` to create; a stale revision is `CONFLICT`. This is optimistic concurrency with no locks.
- Published components are immutable: publish refuses an existing version with `ALREADY_EXISTS` and there is no update or delete operation. The content hash is the core canonical hash.
- Identifiers are `[A-Za-z0-9][A-Za-z0-9._-]{0,127}`, component names follow the component name pattern and versions the core version parser. Values must be JSON and are size bounded; assets must be one of four image types whose bytes match the declared type and are size bounded; counts are bounded.
- Returned values are independent copies, so a caller cannot change what an adapter holds.
- Two reference adapters ship: memory and file system. One conformance suite, exported as a test fixture, runs against both and can be run against a host's own adapter.
- `assetResolverFor` bridges the asynchronous asset store to the synchronous renderer resolver by loading the assets a document names before rendering.

## Consequences

- Hosts implement a small surface and can verify it with the suite.
- A database adapter is a host concern; the ports do not leak storage details.
- The designer library view is filled by the host from `ComponentStorage` and refreshed after a publish.
