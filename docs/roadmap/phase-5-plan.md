# Phase 5 implementation plan: components and lifecycle

Branch: `phase/5-components-and-lifecycle`, advanced by fast-forward from the accepted `phase/4-data-and-tables`. Scope: `src/designer` and its entry point `docstudio/designer`, with no change to the template schema, the expression language, the renderer or the compiler. Nothing from this phase goes to `main` (ADR 0007). Estimated 4 weeks for 2 to 3 engineers.

## Objective

Let authors reuse and evolve documents safely: browse a component library, insert pinned component instances with props and slots, author a template as a reusable component, publish immutable versions, see what depends on a version, upgrade or roll back a pin with a preview of the impact, and see and accept a schema migration when an older template is opened. Core already defines pinned references (`name@major.minor.patch`), the synchronous `ComponentStore`, expansion, dependency extraction, locks and migrations; this phase adds the lifecycle around them and the editors for it. Persistence stays the host's job (Phase 6 adds adapters).

## Decisions applied

- **Host port, synchronous view.** The designer talks to a `ComponentLibrary` interface with synchronous reads (`list`, `get`) that the host backs with a cache, and a `publish` call that returns a result. Asynchronous storage is the host's concern and is reported back by replacing the library value or through its own callbacks.
- **Reference implementation.** `createMemoryLibrary` is a small in-memory library used by tests and examples; it is not a storage adapter and is not a published feature of the host contract.
- **Immutability.** A published version is never changed or removed by the designer. A change is a new version; a rollback is a re-pin, never a deletion.
- **Pins only.** There is no "latest" at render time. Upgrade and rollback edit the pinned references of the open template (imports and component nodes) in one undoable command.
- **No core changes.** Component authoring uses the existing `allowProps` and `allowSlots` validation options, compile takes the store through `components`, and migrations come from a host `MigrationRegistry`.
- **Dependents come from a catalog port.** The host supplies the templates and components to scan; the designer extracts dependencies with `extractDependencies` and never reads storage itself.

## In scope

| Area                  | Deliverable                                                                                                                                                                                          |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Library model         | `ComponentLibrary` port, `createMemoryLibrary`, version helpers (parse, compare, bump), content hashes, `ComponentStore` adapter for compile                                                         |
| Library panel         | List components and versions, search, show a version's description, insert an instance of a chosen version                                                                                           |
| Component instances   | Insert with a pinned import, edit props with the expression editor in the call scope, edit named slots as their own layer regions with drop rules, canvas preview of the expanded component          |
| Authoring mode        | `mode: 'component'` for the editor: `slot` node in the toolbox and inspector, sample props for `$props` paths and previews, validity with props and slots allowed                                    |
| Publish               | Publish dialog: choose major, minor or patch bump, notes; checks for validity, dependency pins, cycles, unchanged content and existing versions; immutable result with a hash and a lock summary     |
| Versions and rollback | Version list with hashes and notes, view an old version read-only, roll back an instance or all instances of a component to an earlier pinned version in one undoable step                           |
| Dependents            | "Used by" for a component version across the catalog, direct and transitive, with a warning before publishing a breaking (major) change                                                              |
| Upgrade               | List of pinned components with newer versions, impact preview from expanding with the new version (diagnostics before and after), upgrade one or all in one undoable step                            |
| Migrations UX         | On opening a template with an older schema version, run the host `MigrationRegistry`, show the steps and diagnostics, and let the author accept the migrated document or keep the original read-only |
| Packaging and tests   | Same `docstudio/designer` entry, size budget revisited, unit tests for the pure layers, Chromium tests for interactions, accessibility and right-to-left cases, reference docs, ADRs, reports        |

## Out of scope

Storage adapters, asset managers, authentication, authorization of who may publish, deployment (Phase 6); a component marketplace, search across hosts, comments and review workflows; automatic semantic version inference from content; merge of divergent versions; editing the schema or the migration chain; collaborative editing.

## Public API (planned)

```
ComponentLibrary: list(), get(name, version), publish(request)
createMemoryLibrary(initial?) -> ComponentLibrary
planPublish(library, name, template, bump, notes) -> PublishPlan | refusal
findDependents(catalog, ref) -> Dependent[]
rewriteReferences(document, from, to) -> document
Designer props added: library, catalog, migrations, mode, sampleProps, onPublish(result)
```

## Architecture decisions to record

| ADR  | Decision                                                                                                                                                 |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0028 | Component library port, versions and immutability: the synchronous view, the memory reference, version bumps, hashes, what publish checks                |
| 0029 | Instances, slots and authoring mode: import handling, props and slot editing, region layers for slots, sample props and the component validation options |
| 0030 | Dependents, upgrade and rollback: the catalog port, transitive dependents, pin rewriting as one command, impact preview from expansion diagnostics       |
| 0031 | Migrations in the designer: when migration runs, the banner and accept flow, read-only original, what is stored                                          |

## Milestones

| #   | Milestone                                                                                                                              | Depends on |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| F1  | Foundations: library port, memory library, versions and hashes, publish planning, dependents, reference rewriting, ADRs 0028 to 0031   | Phase 4    |
| F2  | Library panel and instances: listing, insert with pinned import, props and slots editing, canvas preview through the store             | F1         |
| F3  | Authoring mode: component mode, `slot` node, sample props, validation options                                                          | F1, F2     |
| F4  | Publish and versions: publish dialog and checks, version list, immutable results, read-only view of an old version                     | F1, F3     |
| F5  | Dependents, upgrade and rollback: used by, upgrade list with impact preview, undoable re-pinning                                       | F1, F2, F4 |
| F6  | Migrations UX: detect, run, banner, accept or keep read-only                                                                           | F1         |
| F7  | Quality: accessibility, right to left, performance with a large library, security notes, size budget, documentation, completion report | F2 to F6   |

Each milestone follows the earlier phases: criteria fixed here first, implementation with tests, reference documentation and an ADR where a decision warrants one, a milestone report, `pnpm run verify` on Linux, commits in logical groups, a push, green Linux CI recorded, then the next milestone.

## Milestone acceptance

| #   | Criteria                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | The memory library never changes or removes a published version, proven by tests that freeze stored values and try to republish; version helpers agree with the core version parser; `planPublish` refuses invalid, cyclic, unpinned, unchanged and already published inputs with a reason; `findDependents` equals a brute force scan on generated catalogs including transitive dependents; `rewriteReferences` changes only the named reference and always yields a valid template |
| F2  | The library lists every component with versions; inserting one adds a valid pinned import and instance in one undo step; props are edited with the expression editor; slots show as their own layer regions that accept drops; the canvas shows the expanded component and updates when props change                                                                                                                                                                                  |
| F3  | In component mode the toolbox offers `slot`, `$props` paths are suggested from the sample props and previewed, validation allows props and slots, and the same template is refused those constructs in template mode                                                                                                                                                                                                                                                                  |
| F4  | Publishing creates the next version with a hash and notes, and republishing unchanged content, an existing version or an invalid component is refused with a message; published versions open read-only; every refusal leaves the library unchanged                                                                                                                                                                                                                                   |
| F5  | The dependents of a version are listed with transitive ones marked; an upgrade preview shows the diagnostics of the expansion before and after; upgrading or rolling back one or all pins is one undo step and the template stays valid                                                                                                                                                                                                                                               |
| F6  | An older template is migrated with the host registry, the steps and diagnostics are shown, accepting replaces the document in one undoable step, keeping the original leaves it read-only, and a gap or failed migration is reported without crashing                                                                                                                                                                                                                                 |
| F7  | The phase acceptance criteria below hold with evidence                                                                                                                                                                                                                                                                                                                                                                                                                                |

## Phase acceptance criteria

1. **Reuse works end to end.** A component can be authored, published, inserted into a template with props and slots, previewed, upgraded and rolled back through the UI.
2. **Immutability.** Published versions never change; every refusal leaves the library unchanged; tests prove it.
3. **Pinned references.** Every reference is exact; upgrade and rollback rewrite only the named reference, in one undo step, and the result validates.
4. **Impact visibility.** Dependents (direct and transitive) and the expansion diagnostics of an upgrade are shown before anything changes.
5. **Migrations.** Older templates are migrated visibly and safely; gaps and failures are reported.
6. **Edit fidelity.** Every edit yields a valid template or is refused with no state change; component templates are validated with props and slots allowed and refused them otherwise.
7. **Shared renderer.** The canvas shows the compiled and rendered result, including expanded components, only through the shared pipeline.
8. **Right to left and accessibility.** The new panels work in right-to-left; every control is keyboard operable with names, roles and announcements.
9. **Safety.** The designer never evaluates component or template content, validates version and name strings, bounds library size and nesting, and every defence has a test.
10. **Performance.** A library of 200 components with 10 versions each and a template using 100 instances stay interactive within recorded budgets.
11. **Packaging.** `pnpm run package:check` passes, no new entry point, the size budget is revisited and recorded.
12. **Governance.** `pnpm run verify` and Linux CI pass; no comments; no em dashes; ADRs 0028 to 0031; completion report with real evidence.

## Test strategy

Pure layers (versions, library, publish planning, dependents, reference rewriting) in plain Node with seeded property tests, including a brute force comparison for dependents and a differential check against core expansion for upgrade previews. Components and flows in pinned Chromium through Playwright, in both directions, with the Phase 3 and 4 harness. Tests never weaken to pass.

## Dependencies

None new. Hashing uses `hashValue` from core.

## Risks

- The synchronous library view means large libraries must be preloaded by the host; the performance budget measures the designer, not storage.
- Slot content editing reuses the layer tree and drop rules; the first milestone verifies slot containers in the index model before UI work.
- Phase 4 acceptance is recorded; findings on it take priority.
