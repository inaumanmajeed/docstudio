# 0065 Root entry budget for the icon node

## Status

Accepted by the owner on 2026-12-09.

## Context

Capability 8 (the icon node, ADR 0064) measures cleanly within the ADR 0060 pool for three of four touched entries: `core` +502 bytes minified / +101 gzip (5,647 / 3,226 headroom left), `render` +2,663 / +901 (2,938 / 868 left), `designer` +1,512 / +515 (5,401 / 1,679 left). `pdf` is unaffected. `root` (`docstudio`, core + render + `renderDocument`) grew by +3,217 minified / +1,022 gzip, more than `render`'s own delta, leaving only 484 bytes minified and 98 bytes gzip of headroom against the 167,840 / 55,750 budget ADR 0060 set, below that ADR's own stated stop condition (approximately 1,000 bytes minified or 300 bytes gzip).

The gap between `render`'s delta and the larger `root` delta has not been traced to specific files; `pnpm run package:check` passed 29 of 29 at the time of this measurement (root was still inside budget, just below the comfortable-headroom threshold), so there is no incorrect behaviour to fix, only thinning headroom to address before the next capability.

## Decision

Raise `rootEntry` only: from 167,840 to 168,900 bytes minified (+1,060) and from 55,750 to 56,100 bytes gzip (+350). `renderEntry`, `designerEntry`, `coreEntry` and `pdfEntry` are unchanged; their headroom is already adequate. This restores root headroom to about 1,544 bytes minified / 448 gzip, just above ADR 0060's stop condition, not a large buffer for future capabilities.

## Consequences

- `scripts/size-budget.json`'s `rootEntry` values change; nothing else does.
- This does not pre-authorize headroom for capability 9 or beyond, the same disclaimer ADR 0056, 0059 and 0060 itself already carry.
- The unexplained root-versus-render delta gap is not investigated here. If a future capability's root delta is disproportionate again, that is the point to actually trace it file by file, the way `phase-7-renderer-splitting-investigation.md` did for an earlier overage, rather than repeating a small reactive increase a third time.
