# 0058 Designer budget for the info-block schema and compile slice

## Status

Accepted by the owner on 2026-12-07.

## Context

`docs/roadmap/phase-7-info-block-budget-investigation.md` measured the `fieldList` schema, compile and RDT slice (ADR 0057) against the `docstudio/designer` budget set by ADR 0056, before the render case was written. The slice alone, not yet including render, already exceeded the minified budget:

| Metric   | Measured after the shrink investigation | Budget before this ADR |                 Over by |
| -------- | --------------------------------------: | ---------------------: | ----------------------: |
| minified |                                 394,013 |                393,500 |                     513 |
| gzip     |                                 123,814 |                124,000 | not over (186 headroom) |

The investigation found and applied one genuine, safe reduction (extracting a duplicated text-run binder into a shared `src/core/compile/text-runs.ts`, saving 284 bytes minified with no behavior change) before concluding that the remaining 513 bytes are against the approved schema data itself and glue code already at the size of its nearest comparable node types (`qr`, `barcode`), not a sign of an oversized implementation.

## Decision

Raise `designerEntry` minified from 393,500 to 394,200 bytes (+700: the 513 byte measured shortfall plus a 187 byte margin) in `scripts/size-budget.json`. `designerEntry` gzip, `coreEntry`, `renderEntry`, `pdfEntry` and `rootEntry` are unchanged: gzip is not over budget for any entry, and this slice did not touch `render`, `pdf` or the root entry. The render case for `fieldList` is not yet built; it will be measured against this same budget and may need its own decision, per ADR 0057 decision 9.

## Consequences

- `pnpm run package:check` passes once this budget is applied, for the schema, compile and RDT slice only.
- No bundle measurement logic changed; `scripts/package-check.ts` is untouched.
- This increase covers only the measured shortfall for this slice. It does not pre-authorize headroom for the `fieldList` render case, for capability 6 (images from data), or for any other future capability; each still needs its own measurement and, if needed, its own decision.
