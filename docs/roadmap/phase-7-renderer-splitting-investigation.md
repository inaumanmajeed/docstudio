# Phase 7 investigation: renderer splitting and entry point architecture

Status: the targeted split recommended below (section "Recommendation") was implemented on 2026-12-06 exactly as approved: core gained the pure reservation arithmetic, render and the server pipeline were updated, all tests pass. The measured result did not match this document's before/after estimate (section 5): actual savings were about 500 bytes per entry, not the 1,900-plus projected, so `docstudio/render` and `docstudio/designer` remain over budget. See `docs/roadmap/phase-7-renderer-splitting-outcome.md` for the exact measurement and why the estimate was wrong. Nothing further (renderer splitting, another budget change) is implemented pending owner direction.

## Why this investigation

Two consecutive phase 7 capabilities landed over their designer bundle estimate:

| Capability                                        | Estimated (design doc)   | Actual designer delta      |
| ------------------------------------------------- | ------------------------ | -------------------------- |
| Table rules (ADR 0052)                            | not separately estimated | 1,118 minified, 418 gzip   |
| Page regions, schema and compile slice (ADR 0055) | 500 to 700 minified      | 1,018 minified, 312 gzip   |
| Page regions, render slice (this one)             | 600 to 900 minified      | 5,373 minified, 1,670 gzip |

The render slice is the trigger: it is 6 times its own estimate and pushed both `docstudio/render` (over by 3,644 minified, 288 gzip) and `docstudio/designer` (over by 2,862 minified, 696 gzip, against the budget ADR 0055 had just raised) past budget. This document finds out why, with exact numbers, before any further code is written or any budget is raised again.

## Method

All numbers below come from building the real package (`pnpm run build`, `npm pack`, install into a clean consumer, same as `scripts/package-check.ts`) and bundling each public entry with esbuild (`bundle: true, minify: true, treeShaking: true, platform` matching the entry, peers external), reading the esbuild metafile for a per-source-file breakdown of bytes contributed to that specific output. Two commits were built this way: `ff9db0d` (budget raised, render slice not yet written) in a disposable git worktree, and the current working tree (`09772ee`, render slice committed locally). The per-file deltas are therefore exact, not estimated. The analysis script and both raw outputs are not part of the repository; they are throwaway and can be regenerated from the method above.

## 1. Current architecture and import graph

```
docstudio            = core + render (full) + renderDocument
docstudio/core        no dependency
docstudio/render       core
docstudio/designer     core, render (full), pdf, React (peer), @dnd-kit/core (peer)
docstudio/pdf          core
docstudio/server       core, render (full), pdf, Playwright (optional peer, dynamic import)
```

Every entry that touches rendering gets the _entire_ `render` module, because nothing inside it is conditionally loaded:

- `src/render/nodes.ts` statically imports `renderTable` from `table.ts`, `encodeQr`/`qrSvg` from `qr.ts`, and `barcodeBars`/`barcodeSvg` from `barcode.ts` at the top of the file, then calls them directly from a `switch` on node kind. There is no registry indirection on the rendering side (unlike `core/registry`, which the schema/validation side already has for component types). A document that never uses a QR code still pays for `qr.ts`.
- `src/render/index.ts` exports `render` as a single function from one file tree; there is no sub-entry (`docstudio/render/table`, etc.) to import a subset.
- `src/designer/canvas-html.ts` imports `render` from `../render/index.js` to share the canvas and preview code with the real renderer (ADR intent: designer and output must never drift). This is why `qr.js`, `table.js` and `barcode.js` show up again, in full, inside the designer bundle.
- `src/server/service.ts` imports `render` the same way, for the same reason: the server must produce the same HTML the designer previews.
- The root entry (`src/index.ts`) does `export * from './render/index.js'`, so it also carries the whole render module, including this slice's additions, regardless of whether a consumer of `docstudio` ever touches `page.regions`.

Current measured cost of the three optional node renderers, present in every entry above:

| File         | Minified bytes | Share of `docstudio/render` |
| ------------ | -------------: | --------------------------: |
| `qr.js`      |          6,981 |                       15.8% |
| `table.js`   |          4,366 |                        9.9% |
| `barcode.js` |          3,797 |                        8.6% |
| **Combined** |     **15,144** |                   **34.3%** |

This is a pre-existing cost, not caused by this slice (`table.js` grew by 21 bytes this slice; `qr.js` and `barcode.js` did not change at all). It answers investigation task 1 on its own: a third of the render entry is code most documents never execute.

## 2. Exact attribution of this slice's overage

File level delta, `ff9db0d` to the current working tree, for the two over-budget entries:

**`docstudio/render`: 39,273 to 44,604 (+5,331)**

| File                      | Before | After |  Delta |
| ------------------------- | -----: | ----: | -----: |
| `render/render.js`        |  3,699 | 6,031 | +2,332 |
| `render/regions.js` (new) |      0 | 2,000 | +2,000 |
| `core/rdt/regions.js`     |      0 |   548 |   +548 |
| `render/page.js`          |  1,960 | 2,264 |   +304 |
| `render/nodes.js`         |  4,522 | 4,629 |   +107 |
| everything else (6 files) |        |       |    +40 |

**`docstudio/designer`: 386,989 to 392,362 (+5,373)**, same four files (render.js +2,386, regions.js +2,000, core/rdt/regions.js +548, page.js +314, nodes.js +109), plus noise under 40 bytes from designer's own files shifting slightly.

So 97% of the overage (5,184 of 5,331 bytes) is exactly four files: the new `render/regions.ts` module, the new PDF overlay branch inside `render.ts`, the new `@page` rule generator in `page.ts`, and `core/rdt/regions.ts` (written in the previous slice, bundled for the first time now that something finally imports `resolveRegionsForPage`).

This directly answers investigation task 1 versus task 2: lazy-loading QR, barcode and table (task 1) would save real, substantial bytes, but it does not touch any of these four files and would not have prevented this specific overage. Task 2, moving region-specific code out of `render`, is the targeted fix.

## 3. What has to stay in `render`, and what does not

Looking at what each piece of the four files actually does:

**Must stay in render (needs HTML escaping, DOM-free node rendering, or runs for every pdf render regardless of regions):**

- `allShowWinners` (`regions.ts`): picks which `show: "all"` region wins per slot when no overlay is needed. This is what documents with _zero or only `all`_ `page.regions` use, which is the common case and must keep producing byte-identical output (confirmed by `tests/html-stability.test.ts`, unaffected by this slice).
- `resolveRegionsForPage` usage in the screen and print targets: these targets never go through the server, so their region resolution must be computed in the browser-safe render path. This is the 548 bytes of `core/rdt/regions.js` plus a small slice of `render.js` and is not movable.
- The per-region "turn `RdtNode[]` into escaped HTML" step, wherever it happens, because only `render` is allowed to translate nodes to HTML (security rule: escape everywhere, never duplicate the escaping pipeline in a second module).

**Does not need to be in render (pure arithmetic over `Rdt` plus numbers, no HTML, no escaping):**

- `couldApply`, `reservationForSlot`, `marginsForKind`, `marginsByKind`, `tooTallKinds` (`regions.ts`): decide, for the first/odd/even page kinds, how many millimetres to reserve. These never touch a node or produce a string; they are `Rdt` and numbers in, numbers out. This is roughly 1,900 of `regions.ts`'s 2,000 bytes.
- `pageRulesByKind` (`page.ts`, the +304 delta): formats those numbers into an `@page` CSS string. Also pure string formatting, no node rendering.
- The overlay branch's orchestration in `render.ts` (deciding `needsRegionOverlay`, building the `furniture` array, emitting `REGION_TOO_TALL`, assembling the final `PdfLayout`): glue code around the above, not itself HTML generation.

The dividing line is exact: anything that calls `renderNode`/`renderChildren` must stay where the escaping pipeline lives; anything that only computes `{ top, bottom }` millimetres or formats a CSS string does not.

## 4. Proposed architecture

```
docstudio/core    : + reservation math (couldApply, marginsByKind, tooTallKinds) next to the
                     existing resolveRegionsForPage/matchesRegionShow. Pure, Rdt-only, no DOM.
docstudio/render  : screen and print region resolution (unchanged, must stay).
                    pdf target keeps today's single Chromium template path for show:"all" only
                    (Case A, unchanged, byte identical).
                    A small, explicit per-region HTML fragment renderer for the overlay case,
                    reusing the existing node escaping pipeline. No reservation math, no CSS
                    generation, no furniture assembly.
docstudio/server  : owns needsRegionOverlay, the reservation call into core, @page CSS
                    generation, REGION_TOO_TALL, the measure-then-finalize two pass flow, and
                    the furniture document assembly and pdf-lib overlay (ADR 0054).
docstudio/designer: unchanged import shape (core, render, pdf). Shrinks automatically because
                    render shrinks.
docstudio/pdf     : unaffected either way; it never touches page regions.
docstudio         : unaffected either way; it re-exports render, so it shrinks when render does.
```

The public shape of `render()` stays a single synchronous function with the same signature. What changes is internal: `RenderOptions` keeps `measuredRegionHeights` (already added) but the function no longer computes `marginsByKind`/`tooTallKinds` itself when an overlay is needed. Two designs were considered for how `server` gets the per-kind margins without duplicating the escaping pipeline:

**4a. Server computes margins, passes them to render as input.** `RenderOptions` gains `regionMargins?: Readonly<Record<PageKind, { top: number; bottom: number }>>`, computed by `server` calling the (now core-level) reservation functions directly. `render()` only formats the CSS (`pageRulesByKind`, staying in `render/page.ts`, 304 bytes, string formatting only) and renders each region's HTML (the part that cannot move). This keeps `render()` a complete, one-call function for the pdf target; `server` precomputes one input.

**4b. Server renders each region individually and assembles the furniture document itself.** `render` would need a new, narrower export (something like `renderRegionFragment`) that `server` calls once per region, then `server` does all CSS and assembly. This is more server code and a slightly larger public surface change (a new render export) for the same result as 4a.

4a is recommended: it keeps `render()`'s contract (one call, one `RenderResult`) exactly as it is today, is a strictly smaller public API change (one new optional field, already partly true with `measuredRegionHeights`), and keeps the "who renders nodes to HTML" boundary at exactly one function (`render()`), which is the simplest invariant to keep testing.

### Renderer splitting (QR, barcode, table, and by extension a future icon registry)

This is answered separately because, per section 2, it is not what caused the current overage; it is a real, separate optimization worth doing on its own schedule.

The blocking fact: `render()` is a public, synchronous function (`render(rdt, options): RenderResult`), called directly by hosts, by the designer's live canvas on every keystroke, and by the server inside a single Playwright page render. Making it asynchronous to allow `import()` of `qr.ts`/`table.ts`/`barcode.ts` on demand would be a breaking change to the single most-used function in the package, would turn every designer keystroke into an async render cycle (a real interaction latency risk, not just a bundle one), and is out of proportion to the 15 KB at stake.

A registry mirrors what `core/registry` already does for component types, without an async boundary: `nodes.ts`'s `switch` is replaced by a lookup into a small `Map<NodeType, NodeRenderer>` that `render()` accepts (or defaults). The default registry (used by `render()` with no explicit registry, by `designer`, and by `server`) includes every built-in renderer, so **designer and server bundles do not shrink** from this change alone, because they legitimately need to render any node type a document might contain. The win is for a narrower, currently hypothetical consumer: someone who imports `docstudio/render` directly (not through the designer or server) for a document type known in advance not to use QR, barcode or table, and constructs a registry with only the renderers they need. Today there is no such consumer in this repository; `designer` and `server` are the only two render callers, and both need everything.

This means renderer splitting is real, implementable without breaking the sync contract, and does not cost much to build (the registry shape already exists as a pattern to copy from `core/registry/builtins.ts`), but it has no evidence of paying for itself against the two actual budgeted entries (`render`, `designer`) today, because both legitimately need every renderer. It becomes valuable the moment a third, narrower entry point exists, or if a future capability (the icon registry, already flagged in ADR 0052 for this exact review) is itself large enough to be worth making optional.

## 5. Before and after bundle estimates

"Before" is the current, over-budget state. "After" estimates move the ~1,900 bytes of pure reservation math plus the ~304 bytes of CSS formatting from `render`/`designer` into `core` (consumed only by `server`), leaving `render`/`designer` with only the parts that must stay (screen/print resolution, `allShowWinners`, the per-region HTML fragment renderer). The per-region fragment renderer's exact cost cannot be known without writing it; the estimate below treats it as "whatever is left of the current render.js/regions.js delta after removing the arithmetic," which is a measured subtraction, not a guess at new code.

| Entry                         |                                            Budget | Current (over) |             After moving reservation math + CSS formatting to core/server |
| ----------------------------- | ------------------------------------------------: | -------------: | ------------------------------------------------------------------------: |
| `docstudio/render` minified   |                                            40,960 |         44,604 |   approximately 42,100 to 42,700 (within budget, 2,300 to 2,900 headroom) |
| `docstudio/render` gzip       |                                            16,384 |         16,672 |                            approximately 16,000 to 16,150 (within budget) |
| `docstudio/designer` minified |                                389,500 (ADR 0055) |        392,362 | approximately 389,800 to 390,400 (still slightly over or right at budget) |
| `docstudio/designer` gzip     |                                122,700 (ADR 0055) |        123,396 | approximately 122,750 to 122,900 (still slightly over or right at budget) |
| `docstudio/core` minified     |                                           122,880 |        113,479 |          approximately 115,400 (headroom drops from 9,443 to about 7,500) |
| `docstudio/server`            | no budget (Node only, never bundled to a browser) |        179,161 |                      grows by whatever moves in; irrelevant to any budget |

Reading this plainly: moving the arithmetic recovers the `render` entry's own budget with real headroom to spare, but the `designer` entry, which already absorbed ADR 0055's raise, may still need either a small further increase or the renderer splitting work in section 4's second half to fully clear. This is the honest number, not a rounded-up optimistic one; it is why this document recommends measuring the actual split before deciding whether a further, much smaller designer budget change is still needed.

## 6. Migration complexity

1. Move `couldApply`, `reservationForSlot`, `marginsForKind`, `marginsByKind`, `tooTallKinds` from `src/render/regions.ts` to `src/core/rdt/regions.ts` (which already holds `resolveRegionsForPage`/`matchesRegionShow`). Pure function move, same signatures, update call sites. Low risk: these are the 19 unit tests already written in `src/render/regions.test.ts`; they move with the code and keep passing unchanged (the tests call the functions, not anything render-specific).
2. Add `regionMargins` to `RenderOptions` (approach 4a). `render()`'s overlay branch uses the supplied margins instead of computing them; if absent, it falls back to treating every kind as needing zero extra reservation beyond declared, numeric, `show: "all"` content (so a direct `render()` call without going through `server` still produces _something_ safe, just without the full multi-kind optimization, consistent with the project rule that core functions are total and never throw).
3. `server`'s PDF pipeline (`src/server/service.ts`, `src/server/regions.ts`) gains the steps the design doc's "PDF overlay path" already specified: measure auto heights, compute `marginsByKind` (now from `core`), call `render()` again with `regionMargins` and `measuredRegionHeights` filled in, then do the existing render-furniture-and-merge dance (ADR 0054, not yet built). This is new work regardless of this investigation; the only change from the original plan is that the reservation call now goes into `core` instead of being inline in `render`.
4. Re-run `tests/html-stability.test.ts` and the full `src/render/page-regions.test.ts`/`src/render/regions.test.ts` suites after the move; both are already written and are the regression guard for this refactor.

Estimated size: a few hours of mechanical code motion plus re-measuring, not a redesign. No schema change, no RDT change, no public type removed (only `RenderOptions` gains one more optional field alongside `measuredRegionHeights`).

## 7. Compatibility and correctness

- **Public APIs**: `render()` keeps its exact signature and return shape. `RenderOptions` gains one more optional field (`regionMargins`), additive, like `measuredRegionHeights` already is. `core`'s public surface gains the moved functions (already core's style: pure, total, well inside its stated job of schema/validation/binding/expressions, now plus "page geometry arithmetic," which is a natural extension of `resolveRegionsForPage` already living there).
- **Templates and schema migrations**: untouched. This is a rendering-layer refactor; the schema (1.1.0, `page.regions`) and ADR 0053's decisions do not change.
- **Byte identical output for documents without page regions**: unaffected. The Case A (no overlay) path is not touched by this proposal; it already passed `tests/html-stability.test.ts` and stays that way, since the change only concerns the overlay (Case B) branch's internals.
- **HTML stability and PDF parity**: same guard (`tests/html-stability.test.ts`) plus the furniture-specific tests in `src/render/page-regions.test.ts` continue to apply, since the externally observable `RenderResult` shape does not change, only where the margin numbers are computed.
- **RTL behaviour**: `oddEvenSelectors` (the `:right`/`:left` mapping pinned by a dedicated test) is pure and direction-only; it can move with the rest of the arithmetic or stay in `render/page.ts` as simple formatting. Either way, the pinned test in `src/render/page-regions.test.ts` ("maps odd and even to the right CSS page selectors for the document direction") keeps it honest.
- **Browser/server separation**: strengthened, not weakened. Today `render` (bundled into every browser target) carries logic that only ever executes inside the server's PDF pipeline. Moving it to `core` (still browser safe, just not render-specific) and having only `server` call it keeps the existing rule intact (`render` never imports `designer`; `server` never imports `designer`; nothing new crosses a forbidden boundary) while removing dead weight from the two actually-constrained bundles.
- **Existing test coverage**: nothing is weakened or deleted. The 19 `regions.test.ts` cases and the `page-regions.test.ts` suite (19 more cases) move or get a `core`-side home for the arithmetic half; the diagnostic catalog entries for `REGION_TOO_TALL` and `PAGE_RULE_UNSUPPORTED` keep working because the codes and their meaning do not change, only which module raises `REGION_TOO_TALL`.

## 8. Performance impact

No runtime performance change for the common case (Case A, `show: "all"` only): that path is untouched. For the overlay case, moving arithmetic to `core` and calling `render()` twice (once to discover regions needing measurement, once with final margins) is exactly what the design doc's own "PDF overlay path" already specified as the server's job (measure, reserve, draw, merge); this proposal does not add an extra render pass beyond what ADR 0053/0054 already call for, it only relocates which module does the arithmetic in between the two passes. Designer canvas preview performance is unaffected since the designer's screen-target preview never touches the overlay branch at all.

## 9. Developer experience and API trade-offs

- A developer calling `render()` directly for the pdf target on a document using non-`all` region rules, without going through `docstudio/server`, gets a safe but non-optimal result (falls back to zero extra multi-kind reservation) unless they also compute and pass `regionMargins` themselves using the newly public `core` functions. This is a minor new sharp edge, documented in the developer docs the same way `measuredRegionHeights` already is, and is consistent with the project's existing pattern of PDF-quality features requiring the full pipeline (compare: fonts, asset resolution, and the existing header/footer overflow check are already server-only concerns).
- Renderer splitting (if pursued later) would add a new public concept (a node renderer registry) to `docstudio/render`, the first genuinely new extensibility surface there since launch. It is a bigger API decision and deserves its own ADR and owner review when a concrete consumer needs it, not bundled into this fix.

## 10. Comparison of approaches

|                                         | A. Lazy-load qr/barcode/table                                               | B. Move furniture math to core/server                       | C. Split render into base + feature entries                          | D. Combination                                       |
| --------------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------- |
| Fixes the current overage               | No (0 of 5,184 attributable bytes)                                          | Yes (recovers ~1,900 to 2,200 of 5,331/5,373)               | Partially, and only for a new, currently nonexistent narrow consumer | Yes                                                  |
| New public API surface                  | Registry concept (new)                                                      | One new optional `RenderOptions` field (additive)           | New sub-entries, new build/export wiring                             | Sum of whichever parts are taken                     |
| Breaks `render()` sync contract         | No, if done via registry not `import()`                                     | No                                                          | No                                                                   | No                                                   |
| Helps `designer`/`server` bundles today | No (both need every renderer)                                               | Yes, directly                                               | No (both still import the full base + every feature entry)           | Yes, from B                                          |
| Implementation risk                     | Medium (touches the hot node-dispatch path for every render)                | Low (pure function relocation, existing tests move with it) | Medium to high (new build/export surface, new consumer contract)     | Medium, scoped by which parts are done now vs. later |
| Recommended timing                      | Later, with a real narrow consumer or the icon registry as the forcing case | Now, as the direct fix                                      | Later, revisit alongside A when there is a concrete case             | B now; A and C deferred                              |

## Recommendation

Do **B now**: move the pure reservation arithmetic (`couldApply`, `reservationForSlot`, `marginsForKind`, `marginsByKind`, `tooTallKinds`) from `render/regions.ts` into `core/rdt/regions.ts`, and the `@page` CSS formatting from `render/page.ts`'s `pageRulesByKind` alongside it or kept thin in `render` as pure formatting; have `server` (not yet built, this is the next capability slice) call the `core` functions and pass the result into `render()` via a new `regionMargins` option (approach 4a). This is evidence backed (section 2), bounded in effort (section 6), and does not touch the public API beyond one additive option. Re-measure the designer and render entries once this is actually written, since section 5's range (not a point estimate) is the honest uncertainty until the per-region HTML fragment code is actually split out and measured.

Do **not** do A or C now. Renderer splitting (A) is real and worth roughly 15 KB, but it benefits no current consumer (`designer` and `server` both need every renderer) and would be better justified by, and designed alongside, the icon registry ADR 0052 already scheduled before the icon capability. Splitting render into sub-entries (C) has the same "no current narrow consumer" problem and adds the most new public surface for the least proven benefit today.

After B is implemented and measured, if `docstudio/designer` is still over its ADR 0055 budget, that is the moment for a small, specific, evidence-backed budget request, not before.
