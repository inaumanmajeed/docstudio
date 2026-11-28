# Phase 6 implementation plan: integration and production readiness

Branch: `phase/6-integration-and-production`, advanced by fast-forward from the accepted `phase/5-components-and-lifecycle`. Scope: `src/server` (storage ports and adapters, host HTTP handler), documentation, an example host application, deployment files and release preparation. No change to the template schema, the expression language, the compiler or the renderer. Nothing from this phase goes to `main` and nothing is published (ADR 0007, permanent requirement 6). Estimated 4 weeks for 2 to 3 engineers.

## Objective

Show and prove that a host application can adopt DocStudio: persist templates, components and assets behind small interfaces, serve the designer and the PDF service from one backend, and ship it in a container; then make the repository ready for a first release that you authorize. The phase is mostly integration, hardening and documentation rather than new editing features.

## Decisions applied

- **Ports, not a product.** Storage is defined as small asynchronous interfaces in `docstudio/server` with two reference adapters (memory and file system). Databases, object stores and authentication are the host's choice; the example shows where they plug in.
- **One conformance suite.** Every adapter runs the same tests, so a host can run the suite against its own adapter.
- **Server only.** Storage and the host handler live in `docstudio/server` (Node only). The browser side keeps using the designer props (`library`, `catalog`, `sampleData`) and the `docstudio/pdf` client; no new entry point.
- **The example is a fixture.** `examples/host` is private, is not published and is the end to end test of the integration, including a real PDF through the service.
- **Release preparation, not release.** The phase produces a release checklist, a tarball verification script and the documentation. Choosing the license, the registry name and publishing need your explicit authorization and are listed as open decisions.

## In scope

| Area                    | Deliverable                                                                                                                                                                                                                      |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Storage ports           | `TemplateStore` (list, get, save with optimistic revisions, delete), `ComponentStorage` (list, get, immutable publish), `AssetStore` (put, get, list, delete) and an `AssetResolver` bridge for the renderer and the PDF service |
| Adapters                | In-memory adapter and a file system adapter (atomic writes, safe ids, size limits, no path traversal), both passing one conformance suite                                                                                        |
| Host HTTP handler       | `createHostHandler`: REST routes for templates, components, assets and PDF on one Node request listener, with `authorize`, body limits, content type checks and stable error codes                                               |
| Example host            | `examples/host`: a server using the file adapter and the PDF service, and a browser app that embeds the designer, loads and saves templates, publishes components and downloads a PDF                                            |
| Deployment              | A container build file (non-root, Chromium dependencies), health and readiness endpoints, graceful shutdown, configuration through environment variables, and a deployment guide                                                 |
| Release preparation     | Current README and getting started guide, a release checklist, a tarball verification script (contents, exports, install into a clean project), a changelog, versioning and support policy documents                             |
| Security and operations | A consolidated security review of the product, an operations guide (limits, logging, upgrades, backups), and a threat table for the host layer                                                                                   |
| Performance             | Measured end to end figures: save and load of large templates, concurrent PDF jobs through the host handler                                                                                                                      |

## Out of scope

Publishing to a registry, creating tags or releases, choosing the license, a hosted service, authentication providers, database adapters, a CLI, an asset manager UI, collaborative editing, schema changes.

## Public API (planned)

```
TemplateStore, ComponentStorage, AssetStore (types)
createMemoryStorage() -> { templates, components, assets }
createFileStorage({ directory, limits? }) -> { templates, components, assets }
assetResolverFor(assets) -> AssetResolver
createHostHandler({ storage, pdf, authorize?, limits? }) -> request listener
```

## Architecture decisions to record

| ADR  | Decision                                                                                                                                         |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0032 | Storage ports and adapters: the interfaces, revisions and optimistic concurrency, immutability of published components, ids, limits, conformance |
| 0033 | Host HTTP handler: routes, error model, authorization hook, limits, what is deliberately left to the host                                        |
| 0034 | Deployment: container shape, non-root execution, Chromium sandbox handling, health and shutdown                                                  |
| 0035 | Release process: what a release branch contains, verification before authorization, versioning and support policy                                |

## Milestones

| #   | Milestone                                                                                                                                | Depends on |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| G1  | Foundations: storage ports, memory adapter, conformance suite, asset resolver bridge, ADRs 0032 to 0035                                  | Phase 5    |
| G2  | File system adapter: atomic writes, safe ids, limits, traversal tests, conformance                                                       | G1         |
| G3  | Host HTTP handler: routes, authorization, limits, error model, tests over a real server                                                  | G1, G2     |
| G4  | Example host: server and browser app, designer persistence, component publishing, PDF download, end to end Chromium test                 | G3         |
| G5  | Deployment: container file, health and readiness, graceful shutdown, configuration, guide, static checks                                 | G3, G4     |
| G6  | Release preparation: README and guides, checklist, tarball verification script, changelog, versioning and support policy                 | G1 to G5   |
| G7  | Quality: consolidated security review, operations guide, end to end performance, accessibility recheck of the example, completion report | G1 to G6   |

## Milestone acceptance

| #   | Criteria                                                                                                                                                                                                                                                                                          |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1  | The memory adapter passes the conformance suite; saves use revisions and a stale revision is refused; published component versions are immutable and refuse republish; ids and sizes are validated; the asset resolver returns exactly the stored bytes and mime type and nothing for unknown ids |
| G2  | The file adapter passes the same suite, survives a failed write without corrupting the previous value, refuses ids that would leave the directory, never follows links outside it and keeps data across instances on the same directory                                                           |
| G3  | Every route is covered over a real HTTP server: success, validation errors, stale revision (409), not found, unauthorized, oversized and wrong content type; the PDF route returns a real PDF for a stored template; responses carry no internal messages or paths                                |
| G4  | In Chromium the example saves and reloads a template, publishes a component and inserts it, and downloads a PDF whose text matches the preview; the server shuts down gracefully                                                                                                                  |
| G5  | The container file passes static checks (non-root user, no secrets, pinned base, health check); health and readiness answer correctly; shutdown finishes running jobs; configuration errors fail fast with a clear message                                                                        |
| G6  | The tarball script verifies contents, exports and a clean install and type check; the README reflects the real state; the checklist is complete and nothing is published                                                                                                                          |
| G7  | The phase acceptance criteria below hold with evidence                                                                                                                                                                                                                                            |

## Phase acceptance criteria

1. **Adoption works.** The example host persists and serves everything through the ports and produces a real PDF end to end.
2. **Adapters are interchangeable.** Memory and file adapters pass one conformance suite that hosts can reuse.
3. **Immutability and concurrency.** Published components never change; a stale save is refused; tests prove both.
4. **Host layer safety.** Ids, sizes, paths, content types and authorization are enforced; no error contains internal messages, paths or document content; each defence has a test.
5. **Operations.** Health, readiness, graceful shutdown, limits and configuration are documented and tested.
6. **Release readiness.** The tarball verifies, the documents are current and the open decisions are listed; nothing is published.
7. **Performance.** End to end figures are measured and recorded.
8. **Packaging.** `pnpm run package:check` passes; the server entry stays Node only; the browser entries are unchanged in dependencies; budgets for core, render, pdf and root are unchanged and the designer budget is unchanged unless the designer changes.
9. **Governance.** `pnpm run verify` and Linux CI pass; no comments; no em dashes; ADRs 0032 to 0035; completion report with real evidence.

## Test strategy

Adapters through one shared conformance suite in plain Node; the handler over a real `http.Server` on an ephemeral port; the example end to end in pinned Chromium with the real PDF service and a PDF text check; file adapter tests on temporary directories including failure injection; static checks for deployment files. Tests never weaken to pass.

## Dependencies

None new at runtime. Playwright stays an optional peer. Dev dependencies are the existing ones.

## Open decisions for you (not blocking this phase)

- **License.** The package declares `UNLICENSED` and there is no LICENSE file. The permanent rules allow permissive licenses for dependencies; the license of DocStudio itself is yours to choose before any release.
- **Package name and registry.** `docstudio` must be confirmed available and owned before a release.
- **Release authorization.** Publishing, tagging and removing the `private` flag need your explicit authorization (permanent requirement 6).
- **Container verification.** The container file can only be statically checked here; a build and run on a machine with a container runtime is needed before relying on it.
