# Phase 7 bundle architecture review (before capability 6)

Status: review only, requested by the owner after ADR 0059. No code changed as part of this document. Nothing here is a decision; it is evidence for one.

## 1. Current bundle-size measurements and remaining headroom

Measured with `pnpm run package:check` against `scripts/size-budget.json` at commit `e6f2cd6` (pushed, CI green):

| Entry    | Minified | Min budget |  Min headroom |    Gzip | Gzip budget | Gzip headroom |
| -------- | -------: | ---------: | ------------: | ------: | ----------: | ------------: |
| core     |  116,680 |    122,880 |  6,200 (5.0%) |  37,568 |      40,960 |  3,392 (8.3%) |
| render   |   45,508 |     45,700 |    192 (0.4%) |  16,978 |      17,050 |     72 (0.4%) |
| designer |  395,193 |    395,300 |   107 (0.03%) | 124,151 |     124,200 |    49 (0.04%) |
| pdf      |    6,942 |      8,192 | 1,250 (15.3%) |   3,109 |       4,096 |   987 (24.1%) |
| root     |  160,976 |    163,840 |  2,864 (1.7%) |  53,552 |      53,650 |     98 (0.2%) |

`core` and `pdf` have real room. `render`, `designer` and `root` do not: all three have less than half a percent of headroom on at least one metric. **Any new node type, however small, will almost certainly exceed one of these three on its first measurement.** This is not a prediction; it is what happened twice during capability 5 (ADR 0058, then ADR 0059).

## 2. Why the previous capabilities required budget increases

| Capability                       | ADR(s) | What it needed to add                                                                                                                                                                                                                                                                 |
| -------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Table rules                      | 0052   | A table styling feature: 1,118 minified, 418 gzip (designer)                                                                                                                                                                                                                          |
| Page regions, schema and compile | 0055   | Schema, compile, resolver: 1,018 minified, 312 gzip (designer)                                                                                                                                                                                                                        |
| Page regions, render             | 0056   | Overlay rendering, `@page` CSS, furniture assembly: 3,145 minified / 148 gzip (render) and 2,353 minified / 579 gzip (designer), after a targeted code-motion shrink that saved only about 500 bytes, not the roughly 1,900 first estimated (`phase-7-renderer-splitting-outcome.md`) |
| Field list, schema and compile   | 0058   | A new node type's JSON Schema, compile and RDT: 513 minified (designer), after a real 284-byte dedup                                                                                                                                                                                  |
| Field list, render               | 0059   | A new node renderer: 708 minified / 278 gzip (render), 970 minified / 138 gzip (designer), 304 gzip (root)                                                                                                                                                                            |

The pattern is not "this feature is bloated." Every one of these capabilities added a real, approved, used feature, and every one of them was already measured against the available headroom before being accepted. The actual cause is structural: **the budgets have never carried headroom for more than the one capability being measured at the time.** ADR 0052, 0055, 0056, 0058 and 0059 each raised the budget by the measured shortfall of that one capability plus a small margin, by design (quoting ADR 0056: "not a buffer for future capabilities"). That discipline is good practice against padding budgets for speculative work, but it guarantees the next real capability starts at approximately zero headroom, which is exactly the state measured in section 1.

## 3. Which modules contribute most to bundle size

Per-file, minified, inside each entry's own bundle (esbuild metafile, same method as `phase-7-renderer-splitting-investigation.md`):

**`docstudio/core` (116,680 total):**

| File                                     |  Bytes | Share |
| ---------------------------------------- | -----: | ----: |
| `@cfworker/json-schema` (5 files, total) | 24,071 | 20.6% |
| `core/template/schema.ts`                |  8,344 |  7.2% |
| `core/expr/evaluate.ts`                  |  7,112 |  6.1% |
| `core/config/styles.ts`                  |  6,415 |  5.5% |
| `core/validation/semantic.ts`            |  4,328 |  3.7% |
| `core/composite/expand.ts`               |  4,119 |  3.5% |
| `core/compile/build.ts`                  |  4,014 |  3.4% |
| `core/schema-assist/bindings.ts`         |  3,883 |  3.3% |
| `core/sha256.ts`                         |  3,539 |  3.0% |
| `core/compile/table.ts`                  |  3,351 |  2.9% |
| Everything else (27 files)               | 47,504 | 40.7% |

**`docstudio/render` (45,508 total):**

| File                       |  Bytes | Share |
| -------------------------- | -----: | ----: |
| `render/qr.ts`             |  6,981 | 15.3% |
| `render/render.ts`         |  6,092 | 13.4% |
| `render/nodes.ts`          |  4,751 | 10.4% |
| `render/table.ts`          |  4,354 |  9.6% |
| `render/barcode.ts`        |  3,797 |  8.3% |
| `render/style-css.ts`      |  3,149 |  6.9% |
| `render/fonts.ts`          |  2,535 |  5.6% |
| Everything else (11 files) | 13,849 | 30.4% |

**`docstudio/designer` (395,193 total)**, on top of carrying all of `core` and `render` in full:

| File                           |    Bytes | Share |
| ------------------------------ | -------: | ----: |
| `designer/designer-css.ts`     |   21,436 |  5.4% |
| `@cfworker/json-schema`        |   24,071 |  6.1% |
| `designer/Designer.tsx`        |   12,967 |  3.3% |
| `designer/Canvas.tsx`          |   11,890 |  3.0% |
| `designer/messages.ts`         |   10,893 |  2.8% |
| `designer/TableDesigner.tsx`   |   10,729 |  2.7% |
| `designer/inspector-css.ts`    |    9,417 |  2.4% |
| `render/qr.ts`                 |    6,983 |  1.8% |
| `core/template/schema.ts`      |    8,489 |  2.1% |
| Rest of `core` and `render`    |  ~85,700 | 21.7% |
| Rest of `designer` (60+ files) | ~192,400 | 48.7% |

The two CSS files alone (`designer-css.ts` + `inspector-css.ts`) are 30,853 bytes, 7.8% of the entire designer budget, the single largest concentration of bytes under one concern in the whole entry.

## 4. Concrete optimization opportunities, with estimated impact

| #   | Opportunity                                                                                                                                                                                                                                                                                                     |                                                                                                      Estimated impact | Risk                                                                                                                                                                                                                                                                                                                                               | Verdict                                                                                                                                                                                                                                                                                                                                                             |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Consolidate the four near-identical "first seen map, error on repeat" blocks in `core/validation/semantic.ts` (import aliases, page region ids, table column ids, field list item ids) into one shared helper                                                                                                   |                     100 to 300 bytes minified, core only (flows into render/designer/root since all four bundle core) | Low: pure refactor of already-tested, working code, same pattern already proven safe by the `textRuns` extraction in capability 5                                                                                                                                                                                                                  | Worth doing, but too small to fix the structural problem alone                                                                                                                                                                                                                                                                                                      |
| 2   | Lazy-load or registry-split `qr.ts`, `table.ts`, `barcode.ts` (≈15,100 bytes combined) out of `render`'s default path                                                                                                                                                                                           |                                                                   **Zero** for `render`, `designer` or `server` today | Medium: new public registry concept on `docstudio/render`, and `render()` would need to stay synchronous (an async split was already rejected in `phase-7-renderer-splitting-investigation.md` as a breaking change with real designer-latency risk)                                                                                               | Investigated again in this review and confirmed unchanged: `designer` and `server` both render arbitrary documents and need every renderer; there is still no narrower consumer that would benefit. Do not build this now                                                                                                                                           |
| 3   | Investigated: is `@cfworker/json-schema`'s `format.js` (6,325 bytes) dead weight, since `TEMPLATE_SCHEMA` never uses the `format` keyword?                                                                                                                                                                      |                                                                **Zero**, confirmed by reading the dependency's source | None, since nothing changes                                                                                                                                                                                                                                                                                                                        | `validate.js` imports and unconditionally calls into `format.js` as part of its own keyword dispatch; the reference is real from the bundler's point of view even though our schemas never set `$format`. Not tree-shakeable without forking or replacing the validator, which is a security-relevant ADR 0008 decision, not a bundle optimization. Not recommended |
| 4   | Move `designer-css.ts` and `inspector-css.ts` (30,853 bytes) out of the JS bundle into a separate stylesheet asset                                                                                                                                                                                              |                                                Removes ~30,850 bytes from the **measured** `docstudio/designer` entry | High: changes the designer's integration contract (every host currently gets styling for free from one JS import; this would require every host to also link or import a CSS file), a packaging/export surface change, and, most importantly, **does not reduce what a consumer actually downloads**, only which budget line it is counted against | Not recommended as a bundle _size_ fix. It is a legitimate packaging idea on its own merits (CSS-in-JS vs. a real stylesheet) but would be solving the wrong problem if the goal is less data over the wire                                                                                                                                                         |
| 5   | Set the render/designer/root budgets deliberately for the whole remaining roadmap (capabilities 6 to 9) in one ADR, sized from the real historical cost per capability (roughly 700 to 3,100 bytes minified per entry per capability, section 2), instead of the measured-shortfall-only increments used so far | Removes the recurring stop-measure-ADR cycle for capabilities 6 to 9 (an estimated 3 to 4 more review cycles avoided) | None to the code; the only risk is organizational (less per-capability scrutiny of bundle cost)                                                                                                                                                                                                                                                    | **This is the one lever that actually addresses the structural cause in section 2.** It is a sizing and policy decision, not an architecture change                                                                                                                                                                                                                 |

## 5. Risks to public APIs, package exports, browser compatibility and rendering parity

- **Opportunity 1** (semantic.ts dedup): no risk. Same category of change as the `text-runs.ts` extraction already shipped in capability 5, which kept every diagnostic path and pointer string byte-identical and was proven by the full existing test suite.
- **Opportunity 2** (registry split), if ever pursued: a new public concept on `docstudio/render` (a renderer registry parameter or similar), the first genuinely new extensibility surface there since launch. Must stay additive (`render()` keeps its current synchronous, single-call contract) to avoid a breaking change to the designer's live canvas and the server's single-pass PDF pipeline. Needs its own ADR and owner review before any code is written, exactly as ADR 0052 already scheduled it for the icon capability.
- **Opportunity 4** (CSS extraction), if ever pursued: real compatibility risk. Every current consumer of `docstudio/designer` gets correct styling from one ESM import; splitting styles into a separate file changes that contract for all of them, and needs a `files`/`exports` change in `package.json` (packaging rules territory, `.claude/rules/packaging.md`), plus a migration note for anyone already integrating the designer. Not browser-compatibility-affecting by itself, but a real integration break.
- **Opportunity 5** (budget provisioning): no code, no API, no export, no rendering-parity risk at all. It is a change to `scripts/size-budget.json` and an ADR, nothing else.
- Across all options: no change considered here touches `tests/html-stability.test.ts`'s guarantee, the screen/print/pdf parity tests, or RTL handling. None of them were in scope for any of the options above.

## 6. Recommended architecture and implementation sequence

1. **Now, low effort:** consolidate the four duplicate-id-check blocks in `core/validation/semantic.ts` (opportunity 1). Small, safe, worth doing regardless of the budget decision, and it is the kind of hygiene that keeps future per-capability deltas a little smaller.
2. **Now, a decision not a build:** have the owner decide on opportunity 5, a single forward-looking budget ADR for `render`, `designer` and `root`, sized using the historical per-capability cost in section 2 against the remaining roadmap (capabilities 6 to 9). This is the actual fix for "can future capabilities be added without repeated budget increases."
3. **Deferred, revisit at capability 8:** the QR/barcode/table registry split (opportunity 2) stays on the roadmap exactly where ADR 0052 already put it, revisited when the icon registry capability gives it a real, concrete consumer, or sooner if a host ever needs a narrower render-only entry point. Do not start it speculatively.
4. **Not recommended:** CSS extraction (opportunity 4) and replacing the JSON Schema validator (investigated under opportunity 3). Both are real options in the abstract but do not solve the stated problem (real bytes downloaded) at an acceptable risk today.

## 7. Proposed regression tests and bundle enforcement strategy

- No test currently warns before the hard pass/fail in `pnpm run package:check`. A capability's implementer only learns the budget is exceeded after the code is fully written. Recommend adding a non-blocking headroom warning to `scripts/package-check.ts` (print a note when measured bytes are within, for example, 5% of budget) so the next capability gets an early signal mid-implementation instead of only at the final measurement. This is tooling, not a budget or architecture change.
- Recommend keeping a running ledger of the measured delta per capability (the table in section 2 of this document, and the per-capability investigation docs it is drawn from) in one place, so the next bundle decision does not need to re-derive history from scattered ADRs.
- `scripts/package-check.ts` itself needs no behavior change: its pass/fail budget check is exactly the enforcement mechanism this review relies on, and nothing above proposes loosening it.

## 8. Whether capability 6 can proceed safely under the current architecture

**Not under the current, as-measured budgets.** Render has 192 bytes minified of headroom, designer has 107. Every capability measured so far in this phase has needed at least several hundred bytes minified per entry on its very first slice. Starting capability 6 today would, on the evidence in section 2, almost certainly repeat the exact stop-measure-ADR cycle capability 5 went through twice, on the first commit.

This is not a structural defect that needs a redesign: section 4 and 6 found no large, safe, currently-available code change that would clear meaningful headroom, and the one real structural idea with no payoff today (the registry split) is already correctly scheduled for later, not now. The fix is the sizing decision in section 2/6/item 2: a deliberate, evidence-based budget ADR for the remaining roadmap, made once, instead of reactively, capability by capability.

**Recommendation: GO on capability 6, conditional on the owner first deciding on a forward-looking budget ADR (section 6, item 2).** Proceeding without it is also a valid choice, but should be made knowingly: it means accepting that capability 6's first measurement will very likely need its own immediate ADR, the same way capability 5's did twice.
