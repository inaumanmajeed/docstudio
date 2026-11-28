# 0030: Dependents, upgrade and rollback

Status: accepted for Phase 5.

## Context

Because references are pinned, changing which version a document uses is an edit of the document. Authors need to know what depends on a version and what an upgrade would change.

## Decision

- The host supplies a `Catalog` of templates and components to scan. The designer extracts references with a bounded walk (compared with core `extractDependencies` in tests) and builds direct and transitive dependents, marking transitive ones with the path through components.
- Upgrade and rollback rewrite only the named reference in the imports and the component nodes, collapse duplicate imports, and are applied as one batch command, so one undo restores the document.
- An impact preview expands the template with the target version through the core and shows the diagnostics before and after, without changing the document.
- A major bump shows the dependents before publishing.

## Consequences

- Rollback never deletes a version; it pins an earlier one.
- The preview reports what core reports (unknown slots, invalid components, cycles); it does not guess about visual differences.
