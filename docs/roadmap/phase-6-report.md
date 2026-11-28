# Phase 6 completion report: integration and production readiness

Branch `phase/6-integration-and-production`, advanced from the accepted `phase/5-components-and-lifecycle`. Scope: `src/server` (storage ports and adapters, host handler), the example host, deployment files, release tooling and documentation. No change to the template schema, the expression language, the compiler or the renderer. Plan: `phase-6-plan.md`. Milestone reports: `phase-6-g1-report.md` to `phase-6-g7-report.md`. Nothing was merged to `main` or published.

## Summary

A host can now adopt DocStudio end to end. Templates, published components and assets persist behind three small ports with memory and file system adapters that pass one conformance suite. One request listener serves them over HTTP with revisions, validation, authorization hook and fixed error bodies, and renders stored templates to PDF in real Chromium. The example host embeds the designer, saves and reloads templates, publishes components and downloads a PDF. It validates configuration at startup, exposes health and readiness, shuts down gracefully and has a hardened container file. Release tooling checks the tarball and lists the owner decisions that still block a release.

## Milestones

| Milestone | Delivered                                                                         | Report                 |
| --------- | --------------------------------------------------------------------------------- | ---------------------- |
| G1        | Storage ports, memory adapter, asset bridge, conformance suite, ADRs 0032 to 0035 | `phase-6-g1-report.md` |
| G2        | File system adapter                                                               | `phase-6-g2-report.md` |
| G3        | Host HTTP handler                                                                 | `phase-6-g3-report.md` |
| G4        | Example host with designer and real PDF end to end                                | `phase-6-g4-report.md` |
| G5        | Configuration, health, shutdown, container file, deployment guide                 | `phase-6-g5-report.md` |
| G6        | Release readiness check, guides, checklist, changelog, support policy             | `phase-6-g6-report.md` |
| G7        | Security review, performance, documentation                                       | `phase-6-g7-report.md` |

## Acceptance criteria

| #   | Criterion                    | Result               | Evidence                                                                                                                                                                                   |
| --- | ---------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Adoption works               | Pass                 | `tests/host/host.e2e.test.ts`: assets, component and template stored through the API, real Chromium PDF with the right text, and the browser application saving, reloading and downloading |
| 2   | Adapters are interchangeable | Pass                 | Memory and file adapters both run `describeStorageConformance`, including reopen persistence for the file adapter                                                                          |
| 3   | Immutability and concurrency | Pass                 | Republish refused, stale revision refused, eight concurrent creates yield one success; failed writes keep the old value                                                                    |
| 4   | Host layer safety            | Pass                 | `docs/validation/phase-6-security-review.md` maps each defence to a test; error bodies are fixed messages                                                                                  |
| 5   | Operations                   | Pass with limitation | Health, readiness, shutdown, limits and configuration are documented and tested; the container is only statically checked                                                                  |
| 6   | Release readiness            | Pass                 | `release:check` passes eight checks and lists four open decisions; documents are current; nothing published                                                                                |
| 7   | Performance                  | Pass                 | 2,000 node template saved in 142 ms and loaded in 13 ms; eight concurrent PDFs in 2.5 s                                                                                                    |
| 8   | Packaging                    | Pass                 | `package:check` passes; no entry point, manifest or dependency added; server entry stays Node only                                                                                         |
| 9   | Governance                   | Pass                 | Local verification and the Linux CI result below; no comments or em dashes; ADRs 0032 to 0035                                                                                              |

## Deviations and limits

- The container file was not built or run; no container runtime is available. It is covered by static checks and a standalone bundle run. Building and running it is a checklist step.
- The file adapter supports one process per directory.
- The example authorization is a single shared token; hosts supply their own.
- Signal handling in the example entry file was verified through the programmatic stop; signals are exercised on Linux in the container step.
- `PdfService.render` gained an optional per-request asset resolver, a backward compatible change.
- The example page was not audited again for accessibility beyond the roles and names added.
- No release was made. License, package name, first version and publish authorization are the owner's decisions (`docs/release/checklist.md`).

## Linux CI

| Commit    | Run         | Result  |
| --------- | ----------- | ------- |
| `e9f67f6` | 46134215871 | success |

All six jobs passed, including the real Chromium end to end, deployment and performance tests. The first run (`a012d57`, run 46133792669) failed only the format check of `eslint.config.js`, fixed in `e9f67f6`. The package check passes on Linux (23 of 23) with unchanged size budgets.

## Recommendation

Accept Phase 6 after review of the limits above, then decide the open release items.
