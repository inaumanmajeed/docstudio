# Phase 7 outcome: the targeted renderer split did not clear the budget

Status: the split approved from `docs/roadmap/phase-7-renderer-splitting-investigation.md` is implemented, tested and committed locally, not pushed. This document records the measured result against that document's estimate, and stops per its own stop condition: the result requires a decision the approved task did not cover.

## What was built, exactly as approved

1. `couldApplyToKind`, `reservationForSlot`, `marginsForKind`, `marginsByKind`, `tooTallKinds` (plus the `PageKind`, `KindMargins`, `MinimalPage` types and `PAGE_KINDS` constant) moved from `src/render/regions.ts` into `src/core/rdt/regions.ts`, next to the existing `resolveRegionsForPage`/`matchesRegionShow`. Exported from `src/core/index.ts`.
2. `src/render/regions.ts` now holds only what must stay browser side: `needsRegionOverlay`, `furnitureSources`, `allShowWinners` (now also accepting a measured heights map for `auto` regions), `fallbackMargins` (new, a small, kind independent reservation used when no server supplied margins are given), `boundedHeight`/`boundedGap`, `oddEvenSelectors`.
3. `RenderOptions` gained one additive field, `regionMargins?: Readonly<Record<PageKind, KindMargins>>`. Everything else about `render()`'s signature and return shape is unchanged.
4. `src/server/service.ts` computes `regionMargins` with `isRdt` plus `marginsByKind(rdt, new Map())` (an empty measured map; full `auto` height measurement through Playwright is the next, not yet approved, capability) and passes it into its `render()` call.
5. Regression tests added in `src/server/server.test.ts` prove the handoff: the server computed, kind specific margins appear in the HTML served to Chromium; a direct `render()` call without `regionMargins` falls back to the uniform `all` show winner; a document with no `page.regions` stays on the unaffected template path. `src/core/rdt/regions.test.ts` and `src/render/regions.test.ts` carry the moved and remaining unit tests respectively.

## Measured result

Built with `pnpm run build` and measured with `scripts/package-check.ts` (the same budgeted check CI runs), immediately before and after this change, same commit otherwise:

| Entry                | Metric     |                         Before this change | After this change |        Saved |  Budget |        Still over by |
| -------------------- | ---------- | -----------------------------------------: | ----------------: | -----------: | ------: | -------------------: |
| `docstudio/render`   | minified   |                                     44,604 |            44,105 |          499 |  40,960 |                3,145 |
| `docstudio/render`   | gzip       |                                     16,672 |            16,532 |          140 |  16,384 |                  148 |
| `docstudio/designer` | minified   |                                    392,362 |           391,853 |          509 | 389,500 |                2,353 |
| `docstudio/designer` | gzip       |                                    123,396 |           123,279 |          117 | 122,700 |                  579 |
| `docstudio/core`     | minified   |                                    113,479 |           114,664 | (grew 1,185) | 122,880 | still 8,216 headroom |
| `docstudio/core`     | gzip       |                                     36,622 |            37,036 |   (grew 414) |  40,960 | still 3,924 headroom |
| `docstudio/pdf`      | unaffected |                                      6,889 |             6,889 |            0 |   8,192 |                 fine |
| `docstudio` (root)   | minified   | not separately captured before this change |           157,542 |          n/a | 163,840 | fine, 6,298 headroom |

`core` absorbed the moved code comfortably, as expected. `render` and `designer` did **not** clear budget: both are still over, by about three to six times more than the roughly 500 bytes actually saved.

## Why the saving was much smaller than estimated

The investigation document estimated "roughly 1,900 of `regions.ts`'s 2,000 bytes" for the five moved functions, reasoning from what the functions _do_ (pure arithmetic, no HTML) rather than from a measurement of their isolated size, which is not obtainable before the code exists in its final, separated form. The actual, now measurable, file level delta:

| File                  | Before this change | After this change | Delta |
| --------------------- | -----------------: | ----------------: | ----: |
| `render/regions.js`   |              2,000 |             1,320 |  -680 |
| `core/rdt/regions.js` |                548 |               687 |  +139 |
| `render/render.js`    |              6,031 |             6,077 |   +46 |

Net: -680 + 139 + 46 = -495, matching the measured -499 (small rounding and unrelated file noise elsewhere accounts for the remaining 4 bytes). The five moved functions cost about 680 bytes when isolated from the rest of `regions.ts`, not approximately 1,900. The other roughly 1,320 bytes of the original `regions.ts` (`allShowWinners`, `furnitureSources`, `needsRegionOverlay`, the bounding helpers, `oddEvenSelectors`) were always going to stay, per this document's own section 3, and that section underestimated how much of the file's weight they, not the arithmetic, actually carried. `core/rdt/regions.js` grew by 139, not by the full ~680 moved, which shows tree shaking is working as intended (`render` only reaches `tooTallKinds`, not `marginsByKind`/`marginsForKind`/`reservationForSlot`/`couldApplyToKind`, so most of the moved code's weight lands only in `core`'s own entry, which has room). `render.js` grew slightly (the `regionMargins`/fallback wiring), eating a little of the saving back.

The lesson for future bundle estimates in this project: a before/after projection written before the code exists should be labelled as a reasoned guess, not a number to plan a budget decision around; only a measurement after the actual split is trustworthy, which is exactly why this document exists instead of silently accepting the investigation's number.

## What this does not change

- Every verification step other than the two bundle budget checks passed: policy, licenses, format, lint, typecheck, 1,661 unit tests plus 62 performance tests, docs check, and every other package check (27 of 29; the 2 failures are exactly the two budget checks above). `tests/html-stability.test.ts` is untouched and passing: documents without `page.regions` remain byte identical. RTL mapping, fonts, the furniture HTML fragment rendering, and the diagnostic catalog (`REGION_TOO_TALL`, `PAGE_RULE_UNSUPPORTED`) all still pass their existing and new tests.
- No public API was removed. `RenderOptions.regionMargins` is additive; a caller that does not supply it gets the documented, safe fallback (the uniform `all` show winner applied to every page kind), unchanged from before this split for anyone not going through `server`.
- No bundle budget was changed. `scripts/size-budget.json` is untouched.

## Stop condition reached

Per the approved task's own stop condition: the architecture here does not, on measurement, avoid needing either a further public API change, a budget adjustment, or a different compatibility trade-off to actually clear the two budgets. That decision is outside what was approved for this task. Options as they stand now, with the evidence available:

1. **A small, now evidence backed budget increase** for `render` (about 3,200 minified, 200 gzip) and `designer` (about 2,400 minified, 650 gzip), covering only the measured shortfall, not a buffer for future work.
2. **Proceed with task 1 from the investigation** (lazy loading or a registry for QR, barcode and table) now, since the targeted split alone was insufficient; that was explicitly out of scope for this task and would need its own approval.
3. **Something else the owner decides**, including accepting the current state as a partial, still valuable improvement (it is a real, tested, correct simplification of where this logic lives) while deciding separately on the budget.

## Resolution

The owner chose option 1 on 2026-12-06: ADR 0056 raises `renderEntry` to 44,800/16,700 bytes and `designerEntry` to 393,500/124,000 bytes, sized to the measured shortfall above plus a small margin, not a buffer for future capabilities. `pnpm run package:check` now passes 29 of 29 with headroom: `docstudio/render` 695 bytes minified and 168 gzip to spare; `docstudio/designer` 1,647 bytes minified and 721 gzip to spare. Lazy loading for QR, barcode and table (investigation task 1) and the icon registry review remain unstarted and unapproved. The branch is still not pushed.
