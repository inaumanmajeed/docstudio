# 0053 Page regions with page conditions

## Status

Accepted by the owner for phase 7 on 2026-12-06 as capabilities 2 to 4 under schema 1.1.0 (ADR 0050).

## Context

A document needs its header, footer and a running block (for example patient demographics under the header) to differ by page: a letterhead on the first page only, a different footer on odd and even pages, a closing block on the last page. `page.header` and `page.footer` are each a single region shown on every page. There was no way to show a region on a subset of pages, and no way to size a region from its content. Spike S1 (`validation/phase-7/s1-page-variants/FINDINGS.md`) compared four Chromium-only strategies and found that only rendering the body once and overlaying a second, per page furniture PDF from the same Chromium (strategy C) supports every rule, rich and Arabic content, stable page breaks and tagged PDF structure.

## Decision

1. `page.header` and `page.footer` keep their existing meaning and existing validation: a region shown on every page with a required numeric `height`.
2. A new optional `page.regions` list (maximum 16 entries) adds conditional regions. Each entry is `{ id, slot, show, height, gap, children }`: `id` is a unique identifier for diagnostics and the designer; `slot` is `header`, `subheader` or `footer`; `show` is `all` (default), `first`, `notFirst`, `last`, `notLast`, `odd` or `even`; `height` is a number in millimetres or the literal `"auto"`, which measures the content; `gap` is a number in millimetres, default 0, the space between the region and the next thing in that slot.
3. Resolution is per slot, per page: the last matching entry wins, where `page.header` or `page.footer` counts as an implicit first entry with `show: all`. A page may show a header, a subheader and a footer from different entries. An empty slot renders nothing. Page parity counts physical pages from 1; in a right to left document the renderer maps `odd` and `even` to the CSS right and left page selectors for the document direction.
4. Regions compile like today's header and footer: same scope, expressions, styles and node limits, through the same compiler path. The RDT gains an optional `regions` list alongside the existing `header` and `footer`, so an RDT produced by an older compiler renders as before.
5. PDF rendering: a document that uses only `show: all` (or no `page.regions` at all) keeps today's single Chromium header and footer template path and needs nothing new. A document with any other rule uses the overlay path from spike strategy C, described in ADR 0054, and needs the optional peer named there.
6. Browser print supports `all` and `first` (`first` placed in flow at the top of the first page, matching the existing header behaviour). `notFirst`, `last`, `notLast`, `odd` and `even` are not achievable in browser print (no CSS last page selector, no block content in margin boxes) and produce a `PAGE_RULE_UNSUPPORTED` warning rather than silently wrong output.
7. Screen rendering resolves the regions that match page 1 of 1 by default. `RenderOptions.previewPage: { number, total }` lets a host preview another page's resolution.
8. `height: "auto"` is accepted only on `page.regions` entries, not on `page.header` or `page.footer`, so 1.0.0 and already written 1.1.0 documents are unchanged. `auto` is measured by rendering the region at the page content width on a measuring page and taking its height, rounded up to 0.1 mm.
9. Reserved body space for a page kind is the sum of that kind's header and subheader heights and gaps (top) and footer height and gap (bottom). `REGION_TOO_TALL` is an error when reserved top and bottom space leaves less than 20 mm of body on any page kind. `REGION_OVERFLOW` keeps working, as a warning, for numeric heights whose measured content is taller than declared.
10. A `last` or `notLast` region taller than the regular region of the same slot reserves its extra height on every page for this version, because CSS cannot address the last page when sizing the body margin ahead of knowing the final page count. This is a deliberate whitespace trade-off, accepted for v1; a trailing in flow spacer limited to the last page is a possible later refinement and is not built now because it risks producing an extra blank page.
11. The designer keeps editing `page.header` and `page.footer` through the inspector. `page.regions` is authored through the JSON tab only, with full validation and diagnostics; Layers lists existing regions read only. A visual region editor is deferred.

## Consequences

- Schema 1.0.0 and 1.1.0 documents without `page.regions` compile to the same RDT and render byte identical HTML across all three targets (the pinned reference hashes in `tests/html-stability.test.ts`) and equivalent PDFs. An engine without this feature reads a document with `page.regions` as a newer minor version and rejects the unknown property.
- New diagnostic codes: `PAGE_RULE_UNSUPPORTED` (render, warning), `REGION_TOO_TALL` (validation or render, error). `REGION_OVERFLOW` is reused for `page.regions` entries with a numeric height.
- The overlay path used for any rule other than `all` needs the server side work and optional dependency recorded in ADR 0054; documents that only use `all` never load it.
- Designer bundle impact is measured and reported per slice as the capability is built, against the headroom left by ADR 0052.
