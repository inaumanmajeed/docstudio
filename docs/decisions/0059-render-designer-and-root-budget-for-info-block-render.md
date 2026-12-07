# 0059 Render, designer and root budget for the info-block render case

## Status

Accepted by the owner on 2026-12-07.

## Context

`docs/roadmap/phase-7-info-block-budget-investigation.md` measured the `fieldList` render case (`src/render/field-list.ts`, built on ADR 0057 and 0058) against the budgets in `scripts/size-budget.json`. Unlike the schema and compile slice, no further reduction was found: `field-list.ts` already reuses every shared helper available (`escapeCell`, `renderRuns`, `classAttr` from `common.ts`; `styleDeclarations`, exported from `table.ts` for this purpose rather than duplicated), and its own 1,106 bytes are the grid container, the per-item loop and the `stacked`/`inline` branch, none of it repeated elsewhere. Measured shortfall:

| Entry    |            Before | Budget before this ADR |             After |               Over by |
| -------- | ----------------: | ---------------------: | ----------------: | --------------------: |
| render   |   44,367 / 16,622 |        44,800 / 16,700 |   45,508 / 16,978 |             708 / 278 |
| designer | 394,013 / 123,814 |      394,200 / 124,000 | 395,170 / 124,138 |             970 / 138 |
| root     |  159,822 / 53,218 |       163,840 / 53,248 |  160,976 / 53,552 | 0 minified / 304 gzip |

This is the third capability in a row, after page regions (ADR 0055, 0056), to need a bundle budget increase on first measurement with little or no further headroom found by investigation.

## Decision

Raise the following in `scripts/size-budget.json`, each sized to the measured shortfall plus a small margin:

| Entry    | Metric   |     Old |     New | Change |
| -------- | -------- | ------: | ------: | -----: |
| render   | minified |  44,800 |  45,700 |   +900 |
| render   | gzip     |  16,700 |  17,050 |   +350 |
| designer | minified | 394,200 | 395,300 | +1,100 |
| designer | gzip     | 124,000 | 124,200 |   +200 |
| root     | gzip     |  53,248 |  53,650 |   +400 |

`root` minified is unchanged (160,976 of 163,840, 2,864 bytes headroom; not over budget). `coreEntry` and `pdfEntry` are unchanged.

The recurring pattern noted in the context is accepted as a fact to act on later, not resolved by this ADR: a renderer-splitting or broader bundle review (the kind `phase-7-renderer-splitting-investigation.md` already did once) is likely needed before capability 6, not assumed to be covered by this increase.

## Consequences

- Measured after the change: render 45,508 of 45,700 minified (192 headroom), 16,978 of 17,050 gzip (72 headroom); designer 395,170 of 395,300 minified (130 headroom), 124,138 of 124,200 gzip (62 headroom); root 160,976 of 163,840 minified (2,864 headroom), 53,552 of 53,650 gzip (98 headroom). `pnpm run package:check` passes 29 of 29.
- No bundle measurement logic changed; `scripts/package-check.ts` is untouched.
- Headroom after this ADR is thin everywhere it changed (62 to 192 bytes). This increase covers the measured `fieldList` render case only; it does not pre-authorize headroom for capability 6 (images from data) or any later capability, each of which needs its own measurement and, if needed, its own decision.
- The owner should expect the next capability's first measurement to raise this same question again unless a bundle review happens first; this ADR records that expectation rather than acting on it now.
