# Phase 2 completion report: renderer and PDF

Branch `phase/2-renderer-pdf`. Scope: `src/render`, `src/pdf`, `src/server` and the entry points `docstudio/render`, `docstudio/pdf`, `docstudio/server`. Plan: `phase-2-plan.md`. Milestone reports: `phase-2-r1-report.md` to `phase-2-r8-report.md`. Nothing was merged to `main`, nothing was published and no tags were created.

## Summary

The renderer turns a resolved document tree into HTML and CSS for three targets with escaping and validation at every step; the browser-safe client talks to a Node service that prints with Chromium through Playwright under isolation, limits and SSRF protection. Eight milestones were delivered one by one, each with tests, documentation, a report and CI.

## Milestones

| Milestone | Delivered                                                                           | Linux CI run                                           |
| --------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------ |
| R1        | Escaping, CSS value validation, style serializer, class registry, document skeleton | 46056814065                                            |
| R2        | All non-table nodes, images and assets, QR codes, barcodes                          | 46057862101                                            |
| R3        | Tables                                                                              | 46058405169                                            |
| R4        | Page rules, targets, fonts, right to left                                           | 46059165948                                            |
| R5        | PDF client and request contract                                                     | 46060161766 (after a fix to the diagnostics list test) |
| R6        | PDF service                                                                         | 46062050614                                            |
| R7        | Chromium PDF tests                                                                  | 46062929596                                            |
| R8        | Investigation, performance, packaging, security review                              | see the end of this report                             |

## Acceptance criteria

| #   | Criterion                                                                                          | Result               | Evidence                                                                                                                                                                                      |
| --- | -------------------------------------------------------------------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Pure renderer: byte-identical output, no DOM, Node or Playwright in render and pdf                 | Pass                 | 100 identical renders (`render.test.ts`), 50 per target (`page.test.ts`); boundary policy; the browser bundles of render and pdf contain no `node:` specifier or Playwright (`package:check`) |
| 2   | Injection safety with a test for each defence                                                      | Pass                 | `docs/validation/phase-2-security-review.md` threat table with tests                                                                                                                          |
| 3   | All node kinds on every target, RTL cases                                                          | Pass                 | `nodes.test.ts`, `table.test.ts`, `page.test.ts`, the RTL Chromium tests                                                                                                                      |
| 4   | Pagination: 500 rows with repeated headers and Page X of Y, 5,000 rows within budget, rows unsplit | Pass                 | `tests/pdf/pdf.test.ts`: 500 row report (16 pages), 152-page 5,000 row report in about 2.6 to 4 s                                                                                             |
| 5   | Targets follow ADR 0003                                                                            | Pass                 | Screen, print (in-flow repeat plus margin boxes, verified by printing) and pdf (templates, reserved margins)                                                                                  |
| 6   | Fonts: only registered fonts, header and footer preload, embedded subsets                          | Pass                 | Font registry tests, `fontReport` shows all subset fonts embedded including Naskh                                                                                                             |
| 7   | Preview and PDF parity within one point                                                            | Pass                 | Geometry test comparing PDF positions with DOM positions plus the margin                                                                                                                      |
| 8   | PDF service safety, each tested, recovery from crash and timeout                                   | Pass                 | `server.test.ts` (fake browser), real-browser timeout and relaunch test                                                                                                                       |
| 9   | PDF tests on the four reference documents                                                          | Pass                 | Page count, sizes, text order, fonts, determinism raster comparison with a 0.1 percent tolerance                                                                                              |
| 10  | Arabic and Urdu investigation reported                                                             | Pass with limitation | `phase-2-r8-report.md`: tagging adds structure and language, text extraction remains lossy                                                                                                    |
| 11  | Packaging: server node-only, pdf browser safe, size budgets                                        | Pass                 | `package:check` 22 of 22 including four size budgets                                                                                                                                          |
| 12  | Governance                                                                                         | Pass                 | `pnpm run verify`; no comments; ADR 0018 and 0019; this report                                                                                                                                |

## Decisions recorded

ADR 0018 (renderer conventions), ADR 0019 (PDF service design), and the earlier ADR 0003 and 0004 that the renderer implements.

## Known limitations and follow-ups

- **Arabic and Urdu text layer** remains lossy in the PDF (copy, search, reading order). Mitigations are described in the R8 report.
- **Fonts are host supplied.** The package ships none; tests use the Noto fonts from dev dependencies.
- **Raster baselines** are not committed; regression uses same-rasterizer determinism and geometry checks.
- **QR codes** support byte mode, error correction M, versions 1 to 10 (up to 213 bytes); a real scanner was not available, so correctness rests on an independent structural decoder test.
- **Single Chromium version** is pinned in dev dependencies; a Chromium upgrade needs a rerun of the PDF tests and possibly the geometry tolerances.
- **Phase 0 helpers** (`validation/lib/pdf-inspect.ts`) are reused by the PDF tests until Phase 6 decides where they live.
- Per-client rate limiting, authentication and TLS belong to the host.

## Readiness

All eight milestones and twelve acceptance criteria are met with evidence. Phase 2 awaits the project owner's acceptance. If accepted, `phase/3-designer` advances by fast-forward from `phase/2-renderer-pdf`. Nothing is merged to `main`.

## CI

Linux CI run 46063831385 on `phase/2-renderer-pdf` (commit `18ca3d3`): policy, lint, typecheck, test (including the Chromium PDF tests), build and security all succeeded.
