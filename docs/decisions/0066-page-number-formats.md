# 0066 Page number formats

## Status

Accepted by the owner for phase 7 on 2026-12-09 as capability 9, the last of the current phase 7 order, under schema 1.1.0 (ADR 0050). Full design: `docs/roadmap/phase-7-page-number-formats-design.md`.

## Decision

1. A new `pageNumber` property, `counterStyle`: `decimal` (default), `lowerRoman`, `upperRoman`, `lowerAlpha`, `upperAlpha`. Named to avoid colliding with the universal `style` property every node already has. No new expression function, no new binding scope: it is a plain enum, not bindable, the same as `barcode.format`.
2. Scope is numeral style only. A start offset and a restart per section are out of scope (a different problem, what a count starts from, not how it displays), consistent with ADR 0060's "smallest and most schema-only" sizing and the current owner-approved order's narrower line. "Hide on first" is unaffected; it is already solvable with `page.regions`' `show: "notFirst"`.
3. `counterStyle` passes through compile unchanged when present, defaulted to `decimal` only at render time, the same pattern `format` already has.
4. Screen preview and the body context format the shown number through a small, self-contained conversion function, the same trust model `barcode`/`qr`/`icon` already use. The print target's `@page` margin box threads the style into `counter(page, <css-keyword>)`, a native CSS feature, not an invented one.
5. Chromium's native PDF header and footer template substitution for `class="pageNumber"`/`class="totalPages"` is decimal-only with no override hook (established Playwright, Puppeteer and Chromium behaviour, accepted as given per the owner's decision rather than separately spiked). `needsRegionOverlay` (`src/render/regions.ts`) gains a second trigger alongside today's "`show` is not `all`": header, footer or any region's children contain a `pageNumber` node whose `counterStyle` is not `decimal`. A document using only the default style never pays the overlay's cost; one that asks for a non-decimal style on the actual PDF pays the same proven mechanism `page.regions`' conditional rules already use, for the same underlying reason.
6. The furniture marker system (`FURNITURE_PAGE_NUMBER_MARKER`/`FURNITURE_TOTAL_PAGES_MARKER`) stays unchanged for the decimal case; a non-decimal style produces a style-carrying marker variant so the chosen style survives from furniture HTML generation (once) to per-page substitution (`src/server/furniture.ts`), without changing the existing exported constants' values.

## Consequences

- Schema 1.0.0 documents and 1.1.0 documents without `counterStyle` are unaffected; the four pinned reference documents stay byte-identical.
- No new diagnostic codes.
- This capability's real bundle cost may exceed ADR 0060's reasoned 300 to 1,200 byte estimate, which did not anticipate the overlay-forcing logic; the schema and compile slice is measured and reported first, before the larger render and overlay-forcing slice, given render and root headroom are already thin after capability 8.
- A start offset and restart-per-section remain open for a later decision if a workload needs them; this ADR does not provision for them.
