# 0060 Forward-looking bundle budget for capabilities 6 to 9

## Status

**Proposed.** Not yet accepted. This document changes nothing: `scripts/size-budget.json` is untouched pending the owner's explicit decision. Written per `docs/roadmap/phase-7-bundle-architecture-review.md`, section 6, item 2.

## Context

### Why the exact-shortfall policy is insufficient going forward

Every budget increase in this phase (ADR 0052, 0055, 0056, 0058, 0059) raised the affected entry by the measured shortfall of the one capability on the table, plus a small margin, by explicit design (ADR 0056: "not a buffer for future capabilities"). That discipline correctly prevents padding a budget for speculative work. Its cost, confirmed by measurement after every one of those five ADRs, is that the next real capability always starts at close to zero headroom:

| Entry    | Measured now | Budget now |                             Headroom now |
| -------- | -----------: | ---------: | ---------------------------------------: |
| core     |      116,680 |    122,880 | 6,200 (5.0%) minified, 3,392 (8.3%) gzip |
| render   |       45,508 |     45,700 |      192 (0.4%) minified, 72 (0.4%) gzip |
| designer |      395,193 |    395,300 |    107 (0.03%) minified, 49 (0.04%) gzip |
| pdf      |        6,942 |      8,192 | 1,250 (15.3%) minified, 987 (24.1%) gzip |
| root     |      160,976 |    163,840 |    2,864 (1.7%) minified, 98 (0.2%) gzip |

(Re-measured at commit `cd2bbca`, `pnpm run package:check`, 2026-12-08.) `render`, `designer` and `root` have under half a percent of headroom on at least one metric. Capabilities 6 to 9 are still on the roadmap and have not started. Continuing the exact-shortfall policy means repeating the capability-5 pattern (ADR 0058, then ADR 0059, on the same capability) three or four more times, once per remaining capability, each time pausing implementation to request a decision.

### Historical measurements, re-verified from source, and their limits

Re-read directly from the five existing ADRs and the two renderer-splitting documents (not reused from memory or from the architecture review's summary). Two different kinds of number appear in that history and must not be confused:

- **Raw slice delta**: the total growth a slice of work added, measured immediately before and after that slice, before any shrink or mitigation.
- **Net shortfall**: what the following ADR actually had to add, after any shrink already applied, against the budget in force at the time.

| Capability slice             | Entry    |       Raw delta (minified) | Mitigation applied     |                                      Net shortfall approved | Source                                                                 |
| ---------------------------- | -------- | -------------------------: | ---------------------- | ----------------------------------------------------------: | ---------------------------------------------------------------------- |
| Table rules                  | designer |                      1,118 | none stated            | +2,500 (also absorbed a prior feature's residual tightness) | ADR 0052                                                               |
| Page regions, schema/compile | designer |                      1,018 | none                   |                   fit existing headroom, no increase needed | ADR 0055 context                                                       |
| Page regions, render         | render   |   5,331 (39,273 to 44,604) | code motion, saved 499 |                      +3,840 (budget raised to cover 44,105) | `phase-7-renderer-splitting-investigation.md`, `-outcome.md`, ADR 0056 |
| Page regions, render         | designer | 5,373 (386,989 to 392,362) | code motion, saved 509 |                     +4,000 (budget raised to cover 391,853) | same                                                                   |
| Field list, schema/compile   | designer | 2,252 (392,045 to 394,297) | dedup, saved 284       |                       +700 (budget raised to cover 394,013) | ADR 0058, this session's measurements                                  |
| Field list, render           | render   |   1,141 (44,367 to 45,508) | none found             |                                                        +900 | ADR 0059                                                               |
| Field list, render           | designer | 1,157 (394,013 to 395,170) | none found             |                                                      +1,100 | ADR 0059                                                               |

**What this data supports and does not support:**

- Designer's raw per-slice delta has ranged from **1,018 to 5,373** minified, a 5.3x spread across five data points. Render's raw per-slice delta has two data points, **1,141 and 5,331**, a 4.7x spread. There is no single typical cost; the architecture review's "700 to 3,100 bytes" range was a simplification of the net-shortfall column only, and undersells the real spread once raw deltas and the table-rules figure are included. This document uses the full range, not that simplification.
- The two largest deltas (page regions' render slice, both entries) came from a one-time architectural addition: a PDF furniture-overlay rendering mode with its own `@page` CSS generation and server-side composition. Capabilities 6, 7 and 9, as scoped below, do not describe anything of that shape. Capability 8 (icon registry) is the one explicitly flagged by ADR 0052 as uncertain in the same way, which is why it carries the widest uncertainty band in the allocation below.
- Every mitigation attempted so far (the page-regions code motion, the field-list text-run dedup) saved real but modest bytes (284 to 509), never enough on its own to clear a budget. This session also attempted a further mitigation (consolidating four duplicate-id-check blocks in `semantic.ts`, described in section "Deduplication attempt" below) and it **increased** the bundle by 28 bytes instead of reducing it; it was reverted. The honest lesson from three mitigation attempts: do not plan around a mitigation saving a specific number of bytes before it is built and measured.
- Table rules' render-entry delta was never separately measured in the available ADRs (only its designer delta is recorded). This is a real gap in the historical record, not a zero; it is excluded from the render-entry estimate below rather than assumed to be zero.

### What capabilities 6 to 9 are expected to need

From `project_phase7_fidelity` and `phase-7-plan.md`, the remaining order is: 6 images from data, 7 styled text runs / checkbox glyphs / watermark, 8 icon registry (Lucide, registry-first, no curated set, pending the renderer-splitting review ADR 0052 already scheduled for it), 9 page-number formats. None of these have a design document yet, so no number below is a measurement; each is a reasoned range from the shape of the described work, clearly labeled as such:

| Capability                                      | Likely shape                                                                                                                                                                                                                                                                                                                                                            | Reasoned range (minified, combined render + designer) |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 6. Images from data                             | Extends the existing `image` node's `src` to accept a bound expression; render reuses the existing image path almost unchanged                                                                                                                                                                                                                                          | 1,000 to 2,500                                        |
| 7. Styled text runs, checkbox glyphs, watermark | Three sub-features: per-run styling (schema, compile and render all touch), a new small glyph (comparable in kind to `barcode.ts`, 3,797 bytes, or smaller), a page-level watermark (comparable to a background option)                                                                                                                                                 | 3,000 to 6,000                                        |
| 8. Icon registry                                | Widest uncertainty. If "registry-first, no curated set" holds as ADR 0052 states, the mechanism is comparable to the existing font registry and modest. If a default or sample icon set ships, this could match or exceed the page-regions outlier. This is the one capability most likely to need its own supplemental decision regardless of what this ADR provisions | 1,500 to 8,000                                        |
| 9. Page-number formats                          | Extends `pageNumber.format` options; smallest and most schema-only of the four                                                                                                                                                                                                                                                                                          | 300 to 1,200                                          |
| **Total**                                       |                                                                                                                                                                                                                                                                                                                                                                         | **5,800 to 17,700**                                   |

This range (5,800 to 17,700 combined) is wide because the work is not yet designed. The proposal below sizes toward the middle of this range, not its ceiling, deliberately leaving capability 8 as the one most likely to still need its own decision if it turns out large, consistent with ADR 0052's own plan to revisit renderer splitting before that specific capability.

### Deduplication attempt (requested alongside this ADR)

The architecture review flagged four duplicate-id-check blocks in `src/core/validation/semantic.ts` (import aliases, page region ids, node ids, table column ids, field list item ids, five call sites in four patterns) as a possible 100 to 300 byte saving. Inspected in detail for this document:

- The patterns are not identical: two store a pointer string and read "X is already used at POINTER", two store a numeric index and read "X repeats NOUN N", and the node-id check runs inside the main tree traversal, not as a standalone loop over an array, so it cannot share an array-based helper with the other four at all.
- The two truly identical patterns (table columns, field list items) were extracted into a shared `reportIfDuplicate` helper, kept strictly order-preserving (called from inside each existing per-item loop, not a separate pre-pass, to avoid reordering diagnostics relative to the other checks in the same loop). Regression tests pinning the exact message text for all five call sites were added first (`src/core/validation/semantic.test.ts`), including a new test for page region ids, which had no coverage at all before this review.
- Measured result: **116,708 minified core (+28), 395,221 minified designer (+28)**, the generic helper plus its two message closures cost more than the inline duplication it replaced. Reverted; the regression tests were kept (`d53467e`, committed, not pushed) since they are real, previously-missing coverage independent of the refactor's outcome.
- Conclusion: this specific saving does not exist once actually measured. It is not included in this ADR's sizing.

## Decision (proposed, pending approval)

Raise the following budgets in `scripts/size-budget.json`, as one pool covering capabilities 6 through 9 together, not a per-capability sub-budget:

| Entry           | Metric   | Current budget | Current measured | Current headroom | Proposed budget | Proposed headroom |  Change |
| --------------- | -------- | -------------: | ---------------: | ---------------: | --------------: | ----------------: | ------: |
| `renderEntry`   | minified |         45,700 |           45,508 |              192 |      **52,200** |             6,692 |  +6,500 |
| `renderEntry`   | gzip     |         17,050 |           16,978 |               72 |      **19,150** |             2,172 |  +2,100 |
| `designerEntry` | minified |        395,300 |          395,193 |              107 |     **405,300** |            10,107 | +10,000 |
| `designerEntry` | gzip     |        124,200 |          124,151 |               49 |     **127,400** |             3,249 |  +3,200 |
| `rootEntry`     | minified |        163,840 |          160,976 |            2,864 |     **167,840** |             6,864 |  +4,000 |
| `rootEntry`     | gzip     |         53,650 |           53,552 |               98 |      **55,750** |             2,198 |  +2,100 |
| `coreEntry`     | minified |        122,880 |          116,680 |            6,200 |     **124,880** |             8,200 |  +2,000 |
| `coreEntry`     | gzip     |         40,960 |           37,568 |            3,392 |      **41,560** |             3,992 |    +600 |
| `pdfEntry`      | both     |  8,192 / 4,096 |    6,942 / 3,109 |      1,250 / 987 |   **unchanged** |         unchanged |      +0 |

Rationale per entry:

- **`render`**: historically, a render-touching slice has cost nearly the same absolute bytes in `render` as in `designer` (5,331 vs. 5,373; 1,141 vs. 1,157 across the two measured pairs), because the feature code itself, not surrounding glue, is almost all of the delta. `render` does not need schema/compile-only headroom (capability slices that never touch rendering add nothing to it, as proven by every compile-only slice measured so far adding exactly 0 to `render`). Sized at roughly two render-scale slices (one typical, one large) plus margin.
- **`designer`**: needs both the `render`-equivalent amount and headroom for schema/compile-only slices and any designer-specific UI work a capability might add (none of capability 5's slices added designer-specific UI, since `fieldList` stayed JSON-only; a future capability that does add a toolbox tool or inspector fields would cost more here specifically). Sized at the render amount plus roughly 3,500 for compile-only and UI-specific growth, informed by the 1,018 to 2,252 range already measured for compile-only slices.
- **`root`**: tracks `render`'s growth almost exactly (the same fieldlist render slice added 1,154 to `root` against 1,141 to `render`) and already carries more minified headroom than `render`, so it needs a smaller minified top-up; its gzip is equally critical today (98 bytes) and is sized to match `render`'s gzip provision.
- **`core`**: has the healthiest headroom today and only one clean historical data point for its own entry (field list's total core delta, 1,963 minified / 510 gzip). Not currently at risk for any single capability, but a small supplemental provision is added so four more capabilities cannot cumulatively exhaust it unnoticed between reviews.
- **`pdf`**: unaffected by every capability measured in this phase so far, and none of capabilities 6 to 9 are described as touching the PDF client. No change proposed.

This is sized toward the middle of the 5,800 to 17,700 combined reasoned range above, not its ceiling: it deliberately does not provision for the worst case of capability 8 (a bundled icon set), which stays an open question for that capability's own design document and decision, exactly where ADR 0052 already put it.

## How future capability work consumes and reports this headroom

1. This is one shared pool across capabilities 6 to 9, not four pre-reserved quarters. A capability that needs more than its rough share and a capability that needs less both draw from and return to the same numbers; nothing here hands any one capability an exclusive sub-budget.
2. Every capability still measures and reports its actual `pnpm run package:check` delta per entry when its schema/compile slice lands and again when its render slice lands, exactly as ADR 0052 already requires ("every following capability reports its incremental designer bundle cost"). This ADR changes the ceiling, not the reporting discipline.
3. If a capability's actual measured cost, cumulative with everything already consumed from this pool, would leave less than approximately 1,000 bytes minified or 300 bytes gzip of headroom in any entry, that is the signal to stop and report before continuing, the same stop condition already used throughout this phase.
4. Capability 8 (icon registry) is explicitly flagged as the most likely to exceed its rough share. If its own design document, once written, estimates a cost this pool cannot absorb alongside the other three capabilities, that is its own decision, to be made when that design document exists, not assumed to be covered here.

## When another budget review is required

- Before capability 8's implementation begins, regardless of how much of this pool remains, because ADR 0052 already scheduled the renderer-splitting review at that point and this ADR does not change that schedule.
- If any entry's headroom from this pool drops below the approximately 1,000 bytes minified / 300 bytes gzip stop condition in item 3 above, before capabilities 6 to 9 are all complete.
- Once capability 9 is complete, regardless of remaining headroom, before any capability beyond this phase's current roadmap is started: this ADR provisions for capabilities 6 to 9 only, the same way ADR 0056 and 0059 explicitly disclaimed provisioning for anything beyond the one capability they covered.

## Consequences

- `pnpm run package:check`'s budget checks remain exactly as strict as today: a hard pass/fail against `scripts/size-budget.json`, enforced in `pnpm run verify` and in CI. Nothing here loosens that gate; it only resets where the ceiling sits, once, deliberately, instead of four more times reactively.
- No source code, public API, export, dependency, or rendering behavior changes as part of this ADR. The semantic.ts deduplication investigated alongside this document was not kept (see above) and is not part of this decision.
- Headroom after this ADR, while larger than today, is not unlimited: each entry still has a specific, stated ceiling, and the pool is sized from the real historical range, not an open-ended buffer.
- If accepted, this ADR supersedes ADR 0052, 0055, 0056, 0058 and 0059's "this increase does not pre-authorize headroom for the next capability" language for capabilities 6 to 9 specifically. It does not relax that language for anything beyond capability 9.
