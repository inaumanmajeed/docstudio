# 0067 Root entry budget for page number formats

## Status

Accepted by the owner on 2026-12-09.

## Context

Capability 9's render and overlay-forcing slice (ADR 0066) measured: `core` unchanged (not touched in this slice), `render` +1,609 bytes minified / +523 gzip (50,871 / 18,805 of the 52,200 / 19,150 budget, 1,329 / 345 headroom left, still above ADR 0060's stop condition), `designer` +1,504 / +483 (401,542 / 126,257 of 405,300 / 127,400, 3,758 / 1,143 left, fine). `root` grew +1,610 / +535, almost exactly matching `render`'s own delta this time (no unexplained asymmetry like capability 8's), to 169,104 / 56,243 against the 168,900 / 56,100 budget ADR 0065 set, an actual `pnpm run package:check` failure, not merely thin headroom as flagged in the design document's bundle risk section.

## Decision

Raise `rootEntry` only: from 168,900 to 170,000 bytes minified (+1,100) and from 56,100 to 56,550 bytes gzip (+450). `renderEntry`, `designerEntry`, `coreEntry` and `pdfEntry` are unchanged; `render`'s own headroom (1,329 / 345) is still above ADR 0060's stop condition and does not need adjustment. This clears the actual measured overage (204 / 143) and restores about 896 / 307 bytes of headroom, a working margin rather than a bare pass.

## Consequences

- `scripts/size-budget.json`'s `rootEntry` values change; nothing else does.
- This does not pre-authorize headroom for anything beyond capability 9, the last of the current phase 7 order; the same disclaimer ADR 0056, 0059, 0060 and 0065 already carry.
- `root`'s delta tracking `render`'s delta closely this time, unlike capability 8, is itself useful evidence: the unexplained gap ADR 0065 left open was specific to that capability's own code shape, not a general root-versus-render drift, so it remains appropriately uninvestigated rather than retroactively pursued here.
