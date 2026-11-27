# Phase 0 report

Environment for all gate evidence: macOS 15 (x64), Node 24.20, Chromium 159.0.8154.6 through Playwright 1.65.1, fonts bundled from `@fontsource` (Noto). Gates were run on this machine and then re-run on Linux in CI (ubuntu 24.04, run 46031465361): all six `verify` jobs passed, including the five Chromium gate tests and the package check.

## Acceptance

The project owner accepted Phase 0 after Linux CI passed, with these qualifications on the two limitations:

1. Table rows taller than a page may split across pages. The compiler keeps its diagnostic hint, and the behaviour is documented rather than treated as a defect.
2. The Arabic and Urdu PDF text layer remains a known limitation. It is accepted for Phase 0 only. Arabic text search, copying and accessibility are not considered solved. The Phase 2 investigation (tagged PDF output and any text-layer mitigation) is preserved and must be completed before these capabilities are claimed.

## Summary

| Gate                            | Result                | Decision                                                                                                 |
| ------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------- |
| G1 Pagination and flow layout   | PASS WITH LIMITATIONS | Delegate pagination to Chromium. A row taller than a page is split by the engine.                        |
| G2 Right-to-left text and fonts | PASS WITH LIMITATIONS | Naskh default for Urdu, Nastaliq opt-in, isolate bound values, accept a lossy Arabic text layer for now. |
| G3 Header and footer strategy   | PASS                  | Header and footer templates for PDF, with font preload; in-flow repeat and margin boxes for print.       |
| G4 Preview and PDF parity       | PASS WITH LIMITATIONS | Layout parity within 1 CSS px; pixel regression uses the same rasterizer.                                |
| G5 Fixed layout precision       | PASS                  | Worst error 0.159 mm against 0.5 mm.                                                                     |
| G6 Expression engine            | PASS                  | Adopt the declarative AST design.                                                                        |
| G7 Dependency and license audit | PASS                  | All direct dependencies permissive; one documented development-only exception.                           |
| G8 Designer build versus adopt  | PASS                  | Build; adopt `@dnd-kit/core` for insert and reorder.                                                     |
| Packaging (single package)      | PASS                  | 16 of 16 checks.                                                                                         |

Reproduce: `pnpm run test` runs G1 to G6 (88 tests). `pnpm exec tsx validation/g7-dependency-audit/run.ts` regenerates G7. `pnpm run package:check` runs the packaging checks.

## G1: pagination and flow layout

- Objective: confirm Chromium paginates realistic flow content without a custom engine.
- Procedure: a document with eight keep-together blocks, a 500 row table (rows with long text every 37th row, one row of 900 words taller than a page), a forced page break and Chromium header and footer templates. Assertions run on the PDF text layer. Stress: 5000 rows.
- Expected: header and `Page X of Y` on every page, repeated table header, every row once, rows whole, keep blocks unsplit, forced break honoured.
- Actual: 48 pages; every check passed. Rows whole except the row taller than a page (R-0250). All eight keep blocks on a single page each. Appendix starts a new page. 500 rows rendered in about 0.6 s (167 KB); 5000 rows produced 365 pages in about 3.4 s (1.27 MB).
- Evidence: `validation/artifacts/g1-pagination/` (PDF, page images, `result.json`).
- Findings: header and footer templates initially used a system fallback font; embedding the bundled font in the template fixed it (ADR 0003).
- Risks: very long rows split mid-row; nested tables and merged cells were not tested (out of MVP scope).
- Next action: Phase 2 emits the page break CSS and a diagnostic for unbounded long cells.

## G2: right-to-left text and fonts

- Objective: confirm shaping, alignment, mixed text, tables and font embedding for Arabic and Urdu.
- Procedure: Arabic and Urdu paragraphs in Noto Sans Arabic, Naskh and Nastaliq; mixed English and Arabic or Urdu; digits and punctuation; RTL tables; a hyphenated date with and without bidi isolation. Rasters were inspected and the text layer analysed.
- Actual: shaping, joining, wrapping, right alignment and mirrored tables are correct. All fonts embed as subsets (`NotoSansArabic`, `NotoNaskhArabic`, `NotoNastaliqUrdu`, `NotoSans`). Latin and numeric tokens inside RTL text stay intact. Nastaliq lines collide at line-height 1.4 and are clean at 2.2. An unisolated date in an RTL paragraph shows reversed (`06-01-2032`); a `<bdi>` isolate keeps it intact.
- Limitation: the Arabic-script text layer is lossy: visual order, presentation forms, dotless base letters and NUL characters (767 characters extracted for 422 expected). Copy, search and accessibility of Arabic-script text from the PDF are degraded.
- Evidence: `validation/artifacts/g2-rtl-fonts/`.
- Decision: ADR 0004. Phase 2 evaluates `tagged` and `outline` options and any text-layer mitigation.

## G3: header and footer strategy

- Procedure: the same 4 page document rendered four ways with an Arabic header and `Page X of Y`.
- Actual: Chromium templates work with the Arabic header, correct numbers and only bundled fonts, provided the families are preloaded in the main document (without that, Chromium used system fonts, including a system Nastaliq). `@page` margin boxes work in Chromium 159 (header, Arabic header, page numbers). An in-flow `thead` and `tfoot` repeats the header but cannot number pages. `position: fixed` into the margin paints nothing. Body layout was identical across strategies.
- Evidence: `validation/artifacts/g3-header-footer/` (four PDFs, page images, `strategies.json`).
- Decision: ADR 0003. Untested: images inside header templates.

## G4: preview and PDF parity

- Procedure: one generator, two targets; compare paragraph start and end positions between the DOM and the PDF text layer, and compare rasters at 192 dpi.
- Actual: all eight page-one paragraphs have identical line breaks; vertical positions agree within 0.69 pt and horizontal within 0.32 pt (limit 0.75 pt, one CSS pixel). Pixel comparison of the screen raster against the PDF raster is dominated by glyph anti-aliasing differences between two rasterizers: 3.9 percent raw, 5.3 percent after sub-pixel alignment (tolerance set to 8 percent after measurement; my initial 2 percent target assumed one rasterizer and was wrong). Two PDF renders compared by the same rasterizer were identical (0 pixels).
- Evidence: `validation/artifacts/g4-parity/` (preview, PDF raster, diff image).
- Decision: ADR 0003. Cross-rasterizer pixel numbers are informational; CI regression uses same-rasterizer comparison with pinned Chromium and fonts.

## G5: fixed layout precision

- Procedure: rectangles at known millimetre positions, a 30 degree rotation, overlapping z-index elements in reverse DOM order, positioned text, and an RTL page with a mirrored and a physical offset. Measured from 300 dpi rasters and the text layer.
- Actual: worst edge error 0.159 mm (target 0.5 mm); rotated bounding box 0.066 mm; text origin 0.003 mm; z-index wins over DOM order; mirrored element lands at the right edge; physical offset unaffected by direction. A4 landscape measures 297.01 x 209.89 mm and the document stays on two pages.
- Evidence: `validation/artifacts/g5-fixed-layout/`.

## G6: expression engine

See `docs/validation/g6-expression-ast.md`. 33 tests including property-based tests: parse never throws on arbitrary JSON, evaluation never throws on well-formed expressions, arithmetic is always finite or undefined, and `Object.prototype` is never polluted. A defect was found and fixed: a step-limit abort returned a partial aggregate instead of `undefined`. Decision: ADR 0006.

## G7: dependency and license audit

See `docs/validation/dependency-audit.md`. 21 direct and 137 installed packages; none outside the allowed licenses except the documented development-only MPL-2.0 transitive exception. No vulnerabilities at high severity or above. Stale `pngjs` was removed.

## G8: designer build versus adopt

See `docs/validation/g8-designer-build-vs-adopt.md`. Decision: build; adopt `@dnd-kit/core`. ADR 0005.

## Packaging

`pnpm run package:check` packs the tarball, installs it into a clean project, and verifies: only `dist`, manifest and README are packed; publint is clean; no runtime or peer dependencies are installed; every subpath resolves; internal paths and unknown subpaths are not importable; types resolve under NodeNext and Bundler; browser bundles of `core`, root, `render`, `pdf` and `designer` contain only their own modules and no React, Playwright or Node built-ins; the `server` entry cannot be resolved in a browser bundle and resolves in a Node bundle. Tarball: 2.8 KB, 14 files (placeholder modules).

## Repository

- Local path: `/Users/nauman/Desktop/PDFBUILDER`.
- GitHub: `https://github.com/inaumanmajeed/docstudio`, private. Renamed from the earlier repository name; branches, protection and visibility were preserved.
- `main`: contains only `README.md` and, by permanent rule, will contain only the published build (ADR 0007). `pnpm run policy:main` confirms.
- Phase branches exist on the remote at the initial commit: `phase/0-validation` through `phase/6-integration-and-production`. The local `phase/0-validation` holds all Phase 0 work.
- Branch protection on `main`: pull requests required, six required status checks, enforced for administrators, no force pushes, no deletion, conversation resolution.
- CI: the `verify` workflow ran on `phase/0-validation` after the token gained the `workflow` scope. The first run found two defects in the policy tooling (a macOS-only license exception and a pnpm argument separator), fixed in `3d7ca57`. The run on that commit passed `policy`, `lint`, `typecheck`, `test`, `build` and `security`.
- The remote `phase/0-validation` branch is pushed. No pull request into `main` is opened (ADR 0007).

## Infrastructure

pnpm 12 workspace (tooling members only) around one publishable package at the root; Node 24; TypeScript 6.0.3 (strict plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`); ESLint 10 type-checked strict; Prettier; Vitest 5; esbuild and publint for packaging checks. Policy scripts (with tests) enforce: no comments, no em dashes, no attribution references, no previous project name, no secrets, commit and branch formats, structure, module boundaries, single-package manifest rules and the `main` contents rule. Editor guard hooks apply the same rules to writes and shell commands. Skills, commands, reviewer agents and rules are in `.claude/`.

## Decisions

ADRs 0001 workspace tooling, 0002 single npm package, 0003 pagination and page furniture, 0004 RTL fonts and bidi, 0005 designer built in-house, 0006 expression AST, 0007 main holds only the published build.

## Risks

| Priority | Risk                                                                           | Mitigation                                                                                           |
| -------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| High     | CI has never run; results are from one macOS machine                           | Obtain the token scope, push, and require green Linux CI before Phase 1 work builds on these results |
| High     | Lossy Arabic-script text layer in PDFs                                         | Phase 2 spike on tagged PDF and text-layer options; document the limitation to hosts                 |
| Medium   | Rows taller than a page split mid-row                                          | Diagnostic hint in the compiler; document the behaviour                                              |
| Medium   | Header and footer templates depend on font preload                             | Service-level preload step with a test that fails on any non-bundled font                            |
| Medium   | Designer shows only estimated page breaks                                      | PDF preview is authoritative; label the estimate                                                     |
| Medium   | The `main` rule conflicts with the required status checks configured on `main` | Decide the release automation and protection settings in Phase 6 (ADR 0007)                          |
| Low      | Nastaliq vertical overlap at tight line-height                                 | Opt-in only, minimum line-height 2.0                                                                 |
| Low      | Images inside header and footer templates untested                             | Add to the Phase 2 PDF test suite                                                                    |

## Phase 1 readiness

**GO.** Every gate has evidence and none failed. The conditions were:

1. Done: the branch is pushed and Linux CI is green.
2. Done: the limitations were accepted with the qualifications recorded above.
3. Done: Phase 0 was accepted; `phase/1-core` is advanced by fast-forward from `phase/0-validation`.

### Phase 1 checklist (core, `src/core`)

- Template schema v1 as JSON Schema 2020-12 with generated types; decide, by ADR, between a validator dependency and hand-written validation (published runtime dependencies are currently zero).
- Validation: schema plus semantic checks (references, scope use, expression parse).
- Migration framework with a fixture per migration; migrations run on read and never rewrite published versions.
- Configuration cascade with locks and tokens.
- Binding scopes and missing-data policies with a trace.
- Expression engine promoted from G6 with its tests; formatter registry (date, number, currency, percent, boolean).
- Component registry contracts; composite expansion with version pins, depth limit and cycle detection.
- Compile to the Resolved Document Tree; diagnostics; resource limits.
- Golden tests for the two reference documents (flow report, fixed certificate) plus an RTL variant.
- Boundary and package checks stay green; `core` imports nothing.
