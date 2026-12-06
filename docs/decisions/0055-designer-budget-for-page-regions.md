# 0055 Designer budget for page regions

## Status

Accepted by the owner on 2026-12-06.

## Context

ADR 0053 adds `page.regions` (slot, show, height including `auto`, gap) with schema, semantic validation, composite expansion and compile into `rdt.regions`, all of which run unconditionally for every document and are bundled into the designer entry through `core`. The first slice measured 386,989 bytes minified and 121,726 bytes gzip against the ADR 0052 budget of 387,500 minified and 122,000 gzip, leaving 511 bytes minified and 274 bytes gzip of headroom.

The remaining work for this capability is the render slice (screen and print resolution, reserved space, `@page` rules, `auto` measuring), estimated in `docs/roadmap/phase-7-page-regions-design.md` at 600 to 900 bytes minified, which does not fit the remaining headroom. The first slice's actual cost (1,018 minified) already ran above its own estimate (500 to 700), so the render slice is planned against its upper estimate plus a comparable margin rather than the bare estimate.

## Decision

Raise the designer entry budgets from 387,500 to 389,500 bytes minified (+2,000) and from 122,000 to 122,700 bytes gzip (+700). The other entry budgets (`core`, `render`, `pdf`, root) are unchanged. The architecture is unchanged: no lazy renderer splitting during the capability phase; that review stays scheduled before the icon implementation (ADR 0052).

## Consequences

- Headroom after the first slice becomes 2,511 bytes minified and 974 bytes gzip, enough for the render slice's estimate with margin.
- The render slice still reports its actual incremental cost when it merges. A capability that does not fit the remaining headroom after that still needs its own decision; this ADR does not pre-approve further increases.
- Server side work (the overlay, `@cantoo/pdf-lib`) is not part of the designer entry and does not affect this budget.
