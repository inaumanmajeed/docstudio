# 0052 Designer budget for the phase 7 capabilities

## Status

Accepted by the owner on 2026-12-05.

## Context

The designer entry bundles `core` and `render`, so every capability added to either grows it. After ADR 0049 the budgets were 385,000 bytes minified and 121,000 bytes gzip. Schema 1.1.0 with border sides and divider lines left 118 bytes of gzip headroom. Table rules add 1,118 bytes minified and 418 bytes gzip, after the code was already reduced (one shared record guard, one border line writer). The remainder is the feature itself.

## Decision

Raise the designer entry budgets from 385,000 to 387,500 bytes minified (+2,500) and from 121,000 to 122,000 bytes gzip (+1,000). The other entry budgets are unchanged. The architecture is unchanged: no lazy renderer splitting during the capability phase.

## Consequences

- Every following capability reports its incremental designer bundle cost in its design proposal and again when it merges.
- Renderer splitting (loading the table, QR, barcode or icon renderers on demand) is reconsidered before the icon implementation, using the costs reported by then.
- A capability that does not fit the remaining headroom needs its own decision.
