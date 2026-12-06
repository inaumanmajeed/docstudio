# 0056 Render and designer budget for the reservation split outcome

## Status

Accepted by the owner on 2026-12-06.

## Context

`docs/roadmap/phase-7-renderer-splitting-investigation.md` proposed moving the page region reservation arithmetic out of `render` and into `core`, estimating this would clear the `docstudio/render` and `docstudio/designer` budgets without a further increase. `docs/roadmap/phase-7-renderer-splitting-outcome.md` records the measured result after building exactly that split: both entries improved but did not clear budget, by far less than the estimate (about 500 bytes saved per entry, not the roughly 1,900 the investigation projected). The shortfall, measured against the budgets in place before this change:

| Entry                | Metric   | Measured | Budget before this ADR | Over by |
| -------------------- | -------- | -------: | ---------------------: | ------: |
| `docstudio/render`   | minified |   44,105 |                 40,960 |   3,145 |
| `docstudio/render`   | gzip     |   16,532 |                 16,384 |     148 |
| `docstudio/designer` | minified |  391,853 |                389,500 |   2,353 |
| `docstudio/designer` | gzip     |  123,279 |                122,700 |     579 |

## Decision

Raise `renderEntry` from 40,960/16,384 to 44,800/16,700 bytes (+3,840 minified, +316 gzip) and `designerEntry` from 389,500/122,700 to 393,500/124,000 bytes (+4,000 minified, +1,300 gzip) in `scripts/size-budget.json`. Each increase is sized to the actual measured shortfall plus a small margin (695 minified, 168 gzip for render; 1,647 minified, 721 gzip for designer), not a buffer for future capabilities. `coreEntry`, `pdfEntry` and `rootEntry` are unchanged; the reservation split left `core` with 8,216 bytes minified and 3,924 bytes gzip of headroom to spare, and did not touch `pdf` or the root entry.

## Consequences

- Measured after the change: `docstudio/render` 44,105 of 44,800 minified (695 headroom), 16,532 of 16,700 gzip (168 headroom); `docstudio/designer` 391,853 of 393,500 minified (1,647 headroom), 123,279 of 124,000 gzip (721 headroom). `pnpm run package:check` passes 29 of 29 checks.
- No bundle measurement logic changed; `scripts/package-check.ts` is untouched. No source code, public API, or test changed as part of this ADR; the reservation split itself is recorded in the outcome document above.
- The icon registry review that ADR 0052 scheduled before the icon capability, and the QR, barcode and table lazy loading option from the investigation document, remain unstarted and are not pre-approved by this increase. A future capability that needs more headroom still needs its own decision with its own evidence.
