# 0050 Template schema 1.1.0 and additive properties

## Status

Accepted by the owner for phase 7 on 2026-12-05, with two conditions: documents declaring 1.0.0 may use the new properties, and no version-gated validation is built.

## Context

Phase 7 closes document capability gaps found by comparing DocStudio with a production hospital reporting workload: borders on chosen sides, table rules, header and footer conditions, bound images, styled text runs, a watermark and an icon node. Each is an optional property or node type. None changes the meaning of an existing 1.0.0 property.

`migrate` needs a registered path from a template's version to the supported version, so raising `TEMPLATE_SCHEMA_VERSION` requires a step from 1.0.0.

## Decision

1. The supported schema version becomes 1.1.0. Every phase 7 schema addition is optional and ships under 1.1.0.
2. A built-in identity migration from 1.0.0 to 1.1.0 changes only the version. It is consulted after any registry the host passes, so a host registry that ends at 1.0.0 still reaches 1.1.0 and an existing host keeps working without registering anything.
3. Validation runs after migration, so a template that declares 1.0.0 may use 1.1.0 properties. They are validated as strictly as any other property. There is no version-gated schema.
4. The designer treats a migration that changes only `schemaVersion` as current: the document opens editable and unchanged, with no migration banner.
5. Existing documents keep byte-identical rendered HTML. This is enforced by `tests/html-stability.test.ts`, which pins the HTML of the reference documents in all three targets.

## Consequences

- Compiled `meta.schemaVersion` is `1.1.0` and `meta.migrations` lists the identity step for 1.0.0 templates. `meta.templateHash` and the component lock hashes change, because they hash the migrated template. `meta.treeHash` and `meta.configHash` do not change. The reviewed golden snapshots changed only in those three places.
- A host that stored template hashes from before the bump sees different values for the same content. Hashes are reported, never compared by the engine.
- An engine older than 1.1.0 reads a 1.1.0 template as a newer minor version, warns, and rejects the new properties as unknown.
- Later phase 7 capabilities do not bump the version again unless a property changes meaning.
