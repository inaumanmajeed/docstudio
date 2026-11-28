# Owner review register

Phase 6 was accepted by the owner without a review. This register lists everything that needs a deliberate decision: limitations, deviations, unverified items and open release choices. The owner reviews it and approves each item again; until then a new session must not start release work.

Status values: OPEN (not yet reviewed), APPROVED, CHANGE REQUESTED. The owner or the session records the result in the Decision column during the review.

## How a new session uses this file

When the owner says "get ready": read `handoff.md`, then present this register item by item, ask the owner to approve or change each one, record the answers here, commit and push them, and only then continue.

## A. Release decisions

| #   | Item                                                                                                          | Source                           | Decision |
| --- | ------------------------------------------------------------------------------------------------------------- | -------------------------------- | -------- |
| A1  | License: package is `UNLICENSED`, no license file; choose one (permissive expected)                           | `docs/release/checklist.md`      | OPEN     |
| A2  | Package name `docstudio`: availability and ownership on the registry not confirmed                            | checklist                        | OPEN     |
| A3  | First version: currently `0.0.0`; recommended `0.1.0`                                                         | checklist, `support-policy`      | OPEN     |
| A4  | Authorization to create the release branch, remove `private`, tag, merge to `main` and publish                | ADR 0035                         | OPEN     |
| A5  | Support policy text (latest minor fixed, previous minor security for three months, schema through two majors) | `docs/release/support-policy.md` | OPEN     |
| A6  | Security reporting channel (private contact for vulnerabilities) is not defined                               | support-policy                   | OPEN     |

## B. Unverified or not done

| #   | Item                                                                                                                                                 | Source             | Decision |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | -------- |
| B1  | The example container file was never built or run (no container runtime); only static checks and a standalone bundle run                             | Phase 6 G5         | OPEN     |
| B2  | Signal handling (`SIGTERM`, `SIGINT`) of the example entry file was tested only through the programmatic stop                                        | Phase 6 G5         | OPEN     |
| B3  | Full accessibility audit with a screen reader and an approved rules engine was recommended before release and has not been done                      | Phase 3 report     | OPEN     |
| B4  | The example host page was not re-audited for accessibility                                                                                           | Phase 6 G7         | OPEN     |
| B5  | Browser tests run on Chromium only; Firefox and Safari are untested                                                                                  | Phases 3 to 5      | OPEN     |
| B6  | Linux CI for the last documentation commit `da87355` (and the commit adding this register) was not watched; the last code commit `e9f67f6` was green | this session       | OPEN     |
| B7  | The `main` branch and GitHub protection settings were not re-checked in Phase 6                                                                      | git-workflow rules | OPEN     |

## C. Product limitations

| #   | Item                                                                                                                                                                 | Source                | Decision |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | -------- |
| C1  | Arabic and Urdu text in the PDF has a lossy text layer: copy, search and accessibility are degraded. Accepted for Phase 0 only and not claimed as solved             | Phase 0, 1, 2 reports | OPEN     |
| C2  | Fonts are host supplied; the package ships none (tests use Noto fonts from dev dependencies)                                                                         | Phase 2               | OPEN     |
| C3  | Arabic and Urdu number and date formatting follows runtime ICU data; digits come out Latin in tested runtimes                                                        | Phase 1               | OPEN     |
| C4  | QR codes: byte mode, error correction M, versions 1 to 10 (213 bytes); no real scanner test                                                                          | Phase 2               | OPEN     |
| C5  | A single Chromium version is pinned; upgrading it needs a rerun of PDF tests and possibly tolerances                                                                 | Phase 2               | OPEN     |
| C6  | Raster baselines are not committed; regression uses same-rasterizer determinism and geometry checks                                                                  | Phase 2               | OPEN     |
| C7  | Tree hashing dominates compile time on large documents (pure TypeScript SHA-256); can be turned off. Traces contain data previews and are sensitive                  | Phase 1               | OPEN     |
| C8  | Repeater `as` alias is accepted but unused; no per-binding missing-data override in schema v1                                                                        | Phases 1, 4           | OPEN     |
| C9  | The migration chain is empty (1.0.0 is the first version); the mechanism is proven on fixtures. After a release any schema change needs a version bump and migration | Phase 1               | OPEN     |
| C10 | Schema gained the `slot` node during Phase 1 (ADR 0015) without a version bump because nothing was released                                                          | Phase 1               | OPEN     |
| C11 | On-canvas text editing is out of scope; the keyboard sensor of dnd-kit is not configured (explicit announced commands are used instead)                              | Phases 3, 4           | OPEN     |
| C12 | A 10,000 node layer tree renders 10,000 rows; no virtualisation                                                                                                      | Phase 3               | OPEN     |
| C13 | Component previews pass only top level text, number, boolean and null sample props                                                                                   | Phase 5               | OPEN     |
| C14 | Rollback re-pins references; there is no unpublish or delete of a published version                                                                                  | Phase 5               | OPEN     |
| C15 | Read only mode in the designer is a UI state; hosts must enforce it on storage                                                                                       | Phase 5               | OPEN     |
| C16 | Library port is synchronous; hosts preload it; the memory library is a reference, not a storage adapter                                                              | Phase 5               | OPEN     |
| C17 | Designer entry size budget was raised twice (now 307,200 bytes minified, 98,304 gzip; about 10 percent headroom)                                                     | Phases 4, 5           | OPEN     |
| C18 | `axe-core` was not adopted because it is MPL-2.0; accessibility checks use the Chromium accessibility tree and are not a full WCAG audit                             | Phase 3               | OPEN     |
| C19 | Performance figures come from one development machine; asserted budgets are about three times the measurements                                                       | Phases 3 to 6         | OPEN     |

## D. Host layer limitations (Phase 6)

| #   | Item                                                                                                                                         | Source        | Decision |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | -------- |
| D1  | File adapter: one process per directory; interleaved revisions if two processes share it; no database adapter shipped                        | Phase 6       | OPEN     |
| D2  | Example authorization is a single shared bearer token; real hosts supply authentication, tenant checks, TLS, CORS and per-client rate limits | Phase 6       | OPEN     |
| D3  | Example page content security policy allows inline styles (the designer injects styles)                                                      | Phase 6       | OPEN     |
| D4  | `PdfService.render` gained an optional per-request asset resolver (backward compatible change to an accepted module)                         | Phase 6       | OPEN     |
| D5  | The example has no manifest of its own to keep the lockfile unchanged; its tests live under `tests/host`                                     | Phase 6       | OPEN     |
| D6  | Custom host components are trusted code in the host trust domain                                                                             | security docs | OPEN     |
| D7  | Phase 0 helpers (`validation/lib/pdf-inspect.ts`) are still reused by tests; Phase 0 spikes remain as temporary reference code               | Phases 1, 2   | OPEN     |

## E. Process notes for the owner

- Phases 1 to 6 were each accepted by message; Phase 6 was accepted before reading its report. Reports are in `docs/roadmap/phase-N-report.md` with milestone reports beside them.
- The assistant that built the project verified with tests and Linux CI, but no human review of the code has happened. A code review of the largest areas is advisable before release: `src/core/compile`, `src/render`, `src/server/service.ts`, `src/server/host.ts`, `src/designer`.
- Local memory notes written during the last session are on the old laptop and do not transfer; everything needed is in the repository.
