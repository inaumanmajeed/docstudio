# Phase 7 completion report: document fidelity

Branch `phase/7-fidelity`, created from `0f07fc7`. Scope: the flaw register (step 0), schema 1.1.0, and nine owner-approved capabilities built on top of it: borders and divider lines, page regions with page conditions (three capabilities: show rules, extra running regions, overlay delivery), the `fieldList` node, bound image sources, styled text runs with the `checkbox` node and page watermark, the `icon` node and host icon registry, and `pageNumber` counter styles. 65 commits, 238 files changed. Nothing was merged to `main` or published. Plan: `phase-7-plan.md`. Flaw register: `phase-7-flaw-register.md`.

**Status: accepted for this capability scope.** The EMR reference migration clause in the original exit criteria was not met on this branch; it is moved into a separate, unstarted phase rather than carried forward as an open item here. See "Disposition" below and `phase-8-emr-migration-plan.md`.

## Summary

DocStudio now renders the document furniture and content variation that `phase-7-plan.md`'s audit found missing in 0.2.0, while staying domain neutral: every new node, property and registry is demonstrated with at least one non-medical fixture, and no package surface names a document type or industry.

Ten flaws found by the gate spikes are fixed with a regression test each; one (the Arabic and Urdu PDF text layer) is accepted with a measured mitigation, using the Amiri font, rather than a repair step. The template schema moved to 1.1.0 with an identity migration, additive only. Pages can now show a header, footer or extra running region on `first`, `last`, `odd`, `even` or a specific page, with an auto-measured height; a page can carry borders on chosen sides and dashed or dotted divider lines; a label-and-value `fieldList` grid is available as a reusable layout; an `image` node's source can be bound to data instead of a fixed asset id; text runs can carry inline style and a space-preserving join; a `checkbox` glyph and a page-covering `watermark` are available; an `icon` node renders from a host-supplied, validated SVG registry; and `pageNumber` can render in `lowerRoman`, `upperRoman`, `lowerAlpha` or `upperAlpha` in addition to `decimal`, forced through the existing PDF furniture overlay when Chromium's own decimal-only substitution cannot produce it.

Every capability was proposed as a design document, approved by you before implementation, built test first, and landed as separate reviewable commits (design, ADR, feature, docs with a measured bundle cost). `pnpm run verify` passes locally and Linux CI is green on the branch head (`da8deaa`, confirmed after this report was started). 22 ADRs were written this phase (0046 to 0067), eight of them bundle budget decisions.

## What is not in this phase

Three things called for in `phase-7-plan.md` were deliberately not done, and the exit criterion that depends on one of them is not met:

- **EMR reference migration (workstream 9) has not started.** No EMR document has been rendered against this branch, no comparison gate has run, and no `examples/` migration kit exists. The plan's exit criterion "each migrated EMR document passes its comparison gate" is therefore unmet. Everything else in that criterion (tests, documentation, ADRs, `pnpm run verify`, this report) is met.
- **Workstream 2 (scripts and fonts) beyond the gate finding.** Gate S2b established that Amiri fixes the Arabic/Urdu text layer and is the right font choice; no `docstudio/fonts` subpath was built, no numbering-system-aware digit formatting shipped beyond the locale pattern accepting the subtag (F-07), and no designer font picker exists. Amiri stays host-supplied, as noted in memory.
- **Workstream 8 (generic presets library).** No importable header, footer or key-value block preset templates exist. `fieldList` (capability 5) is a reusable node type, not a preset library.

Within the nine capabilities that were built, scope was narrowed from the plan at each owner approval point, each time with your explicit sign-off before implementation:

- Images from data: bound `src` only; no position, crop or radius.
- Icons: a host-registered SVG set validated against a closed tag and attribute grammar, not a curated/licensed icon set or a designer picker.
- Page numbers: counter style only; no start offset, restart per section, hide-on-first beyond what page regions already allow, or arbitrary text in the format.
- QR/barcodes (fixed as part of the flaw register, not a phase-7 capability): capacity and error-correction levels only (F-09); no colours, centre logo, or additional barcode formats.
- Report blocks: styled runs, checkbox and watermark only; no radio node, signature line, first-page letterhead, PDF metadata or tagged PDF.

The renderer-splitting investigation (so `qr`, `barcode`, `table` and `icon` are not always bundled into `render`) was read and deliberately deferred at capability 8, documented in `phase-7-renderer-splitting-investigation.md` / `-outcome.md`, with a concrete stop condition for revisiting it.

## Capabilities delivered

| #   | Capability                                                               | ADR(s)           | Evidence                                                                                            |
| --- | ------------------------------------------------------------------------ | ---------------- | --------------------------------------------------------------------------------------------------- |
| 0   | Flaw register: F-01 to F-10 fixed or accepted                            | 0046, 0047, 0048 | `phase-7-flaw-register.md`; regression test per flaw                                                |
| -   | Schema 1.1.0, additive, identity migration                               | 0050             | `src/core/template/migrate.test.ts`; 1.0.0 fixtures still validate                                  |
| 1   | Borders on chosen sides, divider `line`, table `rules`                   | 0051             | `src/render/page.test.ts`, `src/render/table.test.ts`                                               |
| 2-4 | Page regions: `show` rules, extra running regions, PDF furniture overlay | 0053, 0054       | `validation/phase-7/s1-page-variants`; `src/render/regions.test.ts`, `src/server/furniture.test.ts` |
| 5   | `fieldList` node (label and value grid)                                  | 0057             | `src/render/field-list.test.ts`; `docs/center/user-guide/guide-field-list.md`                       |
| 6   | Bound `image.src`                                                        | 0061             | `src/core/compile/compile.test.ts`; `examples/docs/src/image-binding.ts`                            |
| 7   | Styled text runs, `checkbox`, page `watermark`                           | 0062, 0063       | `src/render/nodes.test.ts`, `src/render/render.test.ts`; `validation/phase-7/w1-watermark-repeat`   |
| 8   | `icon` node and host `IconRegistry`                                      | 0064, 0065       | `src/render/icons.test.ts`; `examples/docs/src/icon-registry.ts`                                    |
| 9   | `pageNumber.counterStyle`                                                | 0066, 0067       | `src/render/counter-style.test.ts`; `tests/pdf/pdf.test.ts` (real Chromium, lower-roman extraction) |

## Verification

- `pnpm run verify` (policy, licenses, format, lint, typecheck, test, build, package check, dependency audit): passes on the branch head.
- Linux CI on `phase/7-fidelity`: green on `da8deaa` (policy, typecheck, test, security, build, lint all `success`); every intermediate push this phase was watched to green before the next commit.
- 137 test files, approximately 1,471 test cases (unit, property-based, golden RDT/HTML, real-Chromium PDF, designer browser tests, security, RTL).
- Bundle budgets (minified / gzip), measured at the branch head against `scripts/size-budget.json`:

| Entry    | Used              | Budget            | Headroom      |
| -------- | ----------------- | ----------------- | ------------- |
| core     | 119,371 / 38,386  | 124,880 / 41,560  | 5,509 / 3,174 |
| render   | 50,871 / 18,805   | 52,200 / 19,150   | 1,329 / 345   |
| designer | 401,542 / 126,257 | 405,300 / 127,400 | 3,758 / 1,143 |
| pdf      | 6,975 / 3,118     | 8,192 / 4,096     | 1,217 / 978   |
| root     | 169,104 / 56,243  | 170,000 / 56,550  | 896 / 307     |

`render` and `root` have the thinnest headroom; both are below ADR 0060's 1,000 minified / 300 gzip stop condition, which is why ADR 0065 and 0067 each raised `rootEntry` once, measured and owner-approved rather than absorbed silently. Any capability beyond this phase's list should check `render` and `root` headroom first.

## Deviations and limits

- The Arabic/Urdu PDF text layer remains a Chromium/font property, not something DocStudio corrects; Amiri is the documented mitigation (F-08, gate S2b), not bundled.
- Chromium's native `class="pageNumber"`/`class="totalPages"` header/footer substitution is decimal only; non-decimal counter styles force the existing PDF furniture overlay rather than a new mechanism.
- `render` splitting (lazy-loading `qr`/`barcode`/`table`/`icon`) needs a breaking async `render()` API or a new public sub-export, deferred with a stated stop condition, not reopened this phase.
- No container build or signal test beyond what phase 6 already covered; out of scope for phase 7.

## What this means for the exit criteria

`phase-7-plan.md`'s exit criteria read: "Every workstream has tests, documentation center updates and an ADR where required; `pnpm run verify` passes; each migrated EMR document passes its comparison gate; a completion report with evidence exists; you accept the phase." Four of five were met. The EMR migration clause was not, because that work was never started on this branch, per the standing instruction not to start it without being told to. This record is not revised: phase 7 did not fully satisfy its original exit criteria as written.

## Disposition

You accepted phase 7 as complete for its approved document-fidelity capability scope: the flaw register and the nine capabilities in the table above, with the verification, bundle measurements, deviations and limitations recorded in this report standing as delivered evidence. The unmet EMR migration clause is not carried forward as an open item inside phase 7. It is moved into a separate, dedicated phase, scoped in `phase-8-emr-migration-plan.md`, covering the reference migration kit described in the plan's workstream 9 (an EMR document inventory, a data adapter per document and a visual comparison gate per document, all under `examples/`, never under `src/`). That phase is not started and stays unauthorized until you say otherwise. No capability beyond the nine delivered here was added, and no completed capability was reopened, as part of this closure.
