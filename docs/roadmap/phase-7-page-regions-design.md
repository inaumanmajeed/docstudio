# Phase 7 design: page regions with page conditions

Status: proposal for owner approval. Nothing in this document is implemented.

Covers capabilities 2 to 4 of the approved order: header and footer page conditions, repeated blocks on selected pages (for example patient demographics under the header) and content-measured heights with body spacing.

## Goal

A domain neutral way to say which header, footer and running block each page of a document shows (first, last, odd, even, not first), with the body reserving exactly the space those regions need, in screen, print and PDF output, without our own pagination.

## Evidence this design rests on

Spike S1 (`validation/phase-7/s1-page-variants/FINDINGS.md`) compared four strategies on a 6 and a 91 page document. The result that matters here:

- Chromium header and footer templates are one HTML string for the whole document. CSS `@page` selectors (`:first`, `:left`, `:right`) exist but there is no last page selector, and margin boxes hold generated text only.
- Rendering the body once and overlaying a second PDF of per page furniture from the same Chromium (strategy C) supports every rule, rich and Arabic content, stable page breaks, a 91 page cost of 1.9 s, and keeps tagged PDF structure. It needs a PDF library on the server.
- `@cantoo/pdf-lib` 2.11.1 produced identical results to `pdf-lib`.

## Schema (1.1.0, additive)

`page.header` and `page.footer` keep their meaning: a region shown on every page. A new optional `page.regions` list adds regions that apply to chosen pages.

```json
{
  "page": {
    "header": { "height": 20, "children": [] },
    "footer": { "height": 15, "children": [] },
    "regions": [
      { "id": "letterhead", "slot": "header", "show": "first", "height": 40, "children": [] },
      {
        "id": "patientBar",
        "slot": "subheader",
        "show": "all",
        "height": "auto",
        "gap": 2,
        "children": []
      },
      { "id": "lastFooter", "slot": "footer", "show": "last", "height": 15, "children": [] },
      { "id": "oddFooter", "slot": "footer", "show": "odd", "height": 15, "children": [] }
    ]
  }
}
```

| Property   | Values                                                       | Meaning                                                                                  |
| ---------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `id`       | identifier, unique within `regions`                          | Names the region in diagnostics and the designer                                         |
| `slot`     | `header`, `subheader`, `footer`                              | Where the region sits. `subheader` is the block directly under the header (demographics) |
| `show`     | `all`, `first`, `notFirst`, `last`, `notLast`, `odd`, `even` | The pages it applies to. Default `all`                                                   |
| `height`   | number in mm, or `"auto"`                                    | `auto` measures the content                                                              |
| `gap`      | number in mm, default 0                                      | Space between this region and the next thing (the body or the next region)               |
| `children` | template nodes, the same as `page.header.children`           | Bindings, expressions and page numbers work as they do in a header                       |

Resolution: for each slot and page, the last matching entry wins, where `page.header` or `page.footer` counts as an implicit first entry with `show: all`. A page may therefore show a header, a subheader and a footer, each from a different rule. If nothing matches, the slot is empty on that page. Limits: 16 regions, the existing node limits per region.

Page parity counts physical pages from 1. In a right to left document the first page is a left page in CSS terms; the renderer maps `odd` and `even` to the right selectors for the document direction and a test pins this.

## Compile and RDT

The compiler compiles each region like today's header (same scope, expressions, styles, limits) and emits `rdt.regions` with `slot`, `show`, `height`, `gap` and the compiled `children`. `rdt.header` and `rdt.footer` stay as they are, so an RDT from an older compiler renders as before.

## Rendering strategy

| Target | Support                                                                                                                                                                                                              |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PDF    | Every rule. Documents that only use `all` keep today's Chromium templates and need nothing new. Any other rule uses the overlay path (below)                                                                         |
| Print  | `all` as today, and `first` placed in flow at the top of the first page. `notFirst`, `last`, `notLast`, `odd` and `even` are ignored with a `PAGE_RULE_UNSUPPORTED` warning, because browser print has no equivalent |
| Screen | One sheet: renders the regions that match page 1 of 1 by default. `RenderOptions.previewPage: { number, total }` lets a host or the designer preview another page                                                    |

### PDF overlay path

1. Measure. Region content with `height: "auto"` is rendered at the page content width in a measuring page and its height is taken (rounded up to 0.1 mm). Numeric heights are used as given and keep the existing `REGION_OVERFLOW` check.
2. Reserve. The body is rendered with `@page :first`, `@page :right` and `@page :left` margins: the top margin is the page margin plus the header, gap, subheader and gap that apply to that page kind, and the bottom margin likewise for the footer. A rule that can fall on any page kind (`last`, `notLast`) contributes its height to every kind, because CSS cannot address the last page.
3. Count. The body PDF's page count N is read once. It is stable because the furniture does not change body layout.
4. Draw. A furniture document with N pages, each page sized like the body page and holding that page's resolved regions, is rendered by the same Chromium with `{n}` and `{total}` filled in. Fonts are the same registry.
5. Merge. The furniture pages are overlaid on the body pages. The body PDF is loaded and saved, not rebuilt, so its tags and fonts are kept.

If the page counts differ the job fails with `PDF_FURNITURE_MISMATCH`. If the PDF library is not installed and a document needs the overlay, the job fails with `PDF_FURNITURE_UNAVAILABLE` naming the missing peer; it is never silently ignored.

### Dependency

`@cantoo/pdf-lib` as an optional peer of `docstudio/server`, loaded by dynamic import only when a document needs the overlay, like Playwright. Impact analysis (ADR 0053, to be written with the implementation):

- Licence MIT. Direct dependencies `culori` (MIT), `fflate` (MIT), `node-html-better-parser` (MIT), `tslib` (0BSD). All are on the permitted licence list.
- Published size is 26 MB unpacked (sources, two module formats, types), paid only by hosts that install it. Nothing is added to the `docstudio` tarball, to its `dependencies`, or to any browser bundle, including the designer. The runtime dependency count of the package stays one.
- Maintained: last published 2026-09-15. The original `pdf-lib` is unmaintained since 2022 and is not used.
- Open item: confirm the overlay keeps hyperlinks and outlines of the body PDF (not tested in S1). The ADR records the result before the peer is accepted.

## Dynamic heights and body spacing

- `height: "auto"` is allowed on `page.regions` entries only. `page.header` and `page.footer` keep a numeric `height` so 1.0.0 documents are unchanged.
- Reserved space = region heights + gaps for the page kind. Body page margins are unchanged.
- `REGION_TOO_TALL` (error) when the reserved top and bottom leave less than 20 mm of body on any page kind. `REGION_OVERFLOW` (warning) keeps working for numeric heights.
- Trade-off: a `last` region taller than the regular region of the same slot reserves its extra height on every page, because the last page cannot be addressed. Keep last page regions the same height as the others for a tight layout. A refinement (a trailing in flow spacer that only affects the last page) is possible later; it risks creating an extra blank page, so it is not part of the first version.

## Compatibility

- Schema 1.0.0 and 1.1.0 documents without `regions` compile to the same RDT as today and render byte-identical HTML in all three targets (the pinned reference hashes in `tests/html-stability.test.ts`) and equivalent PDFs.
- Documents that declare 1.0.0 may use `regions` (ADR 0050). All new properties are validated strictly.
- An engine without this feature reads a document with `regions` as a newer minor version and rejects the property as unknown.
- The designer keeps editing `page.header` and `page.footer`. Regions are authored in the JSON tab and survive inspector edits; Layers lists them read only. A designer control is deferred with the other designer work. The designer canvas uses the screen target, so it shows the page 1 resolution.
- Browser print support is a subset, documented per target in the template reference.

## Test matrix

| Area             | Cases                                                                                                                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema           | Each `slot` and `show` value, unknown values, duplicate ids, more than 16 regions, `height` `auto` on `page.header` rejected, 1.0.0 declared documents, hostile values  |
| Resolution       | Last match wins, `page.header` as implicit entry, empty slot, every rule on pages 1, 2, 3, N, single page, two pages (first and last overlap)                           |
| Compile          | Bindings and expressions in regions, tokens, locks, RDT shape, deterministic hashes, 1.0.0 documents unchanged                                                          |
| Reservation      | First, odd and even margins differ, `last` reserves everywhere, `auto` heights, gaps, `REGION_TOO_TALL`, numeric overflow warning                                       |
| PDF geometry     | Pixel tests (as the furniture geometry suite): each region sits at the margin, body clear of every region, on first, middle, last pages, with margins 3, 8.5, 15, 20 mm |
| Paper sizes      | A3, A4, A5, Letter, Legal, landscape, a custom size                                                                                                                     |
| Page counts      | 1 page, 2 pages, 1 page with an empty body, a forced blank page, 91 pages and 500 pages (time bound), `{total}` equals the real page count                              |
| Right to left    | Arabic furniture text, mirrored columns, odd and even mapping in an `rtl` document                                                                                      |
| Content          | Rich content, images, tables, page numbers, bound values inside regions; text layer extraction of region text                                                           |
| Failure          | Missing peer, count mismatch, timeout, oversized request, hostile region content (same defences as the body)                                                            |
| Print and screen | `all` and `first` output, ignored rules produce the warning, `previewPage`                                                                                              |
| Regression guard | The four reference documents keep identical HTML hashes and PDF page counts and text; the existing furniture geometry tests pass unchanged                              |
| Parity           | Print and PDF show the same text for documents that only use rules both support                                                                                         |

## Expected bundle size impact

Designer entry headroom after ADR 0052: 1,529 bytes minified and 586 bytes gzip.

| Part                                                                                               | Where it lives                   | Estimate (minified) |
| -------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------- |
| Schema, types, compile of regions                                                                  | `core`, in the designer bundle   | 500 to 700          |
| Screen and print resolution, reserved space and `@page` rules, per region templates in `PdfLayout` | `render`, in the designer bundle | 600 to 900          |
| Measuring, count check, furniture document, overlay                                                | `server`                         | not in the designer |

That is 1,100 to 1,600 bytes minified, about 400 to 600 gzip: at or just over the remaining headroom. To keep the estimate honest the overlay logic and the page kind resolution for PDF stay in `server`, which is not bundled into the designer. The first slice (schema, compile, resolution) will be measured before the rest is built and the result reported. If it does not fit, this is the point to decide on renderer splitting (ADR 0052 already schedules that review before icons).

## Limitations and trade-offs

- PDF overlay needs the optional peer and a second Chromium layout of N small pages. Measured at 1.9 s for 91 pages in the spike.
- A `last` region reserves its height on every page (above).
- Browser print supports `all` and `first` only.
- `show` is a single value, not a list. A list (`["odd", "last"]`) would add schema and resolution work; a later step if a workload needs it.
- A single page size per document, as today. Different sizes per page are out of scope.
- Region content cannot depend on the page except through page numbers and totals.
- The designer authors regions through JSON for now.

## Measured performance baseline (implementation, step 3)

The spike measured strategy C at 1.9 s for 91 pages without fonts (Limitations and trade-offs, above). The built implementation, measured in isolation with `tests/pdf/page-regions-overlay.test.ts` against the shipped server (real embedded Noto Sans and Noto Naskh Arabic fonts, `jobTimeoutMs: 280_000`):

| Target    | Actual pages | Measured time | Bound |
| --------- | ------------ | ------------- | ----- |
| 91 pages  | 92           | 4.4 s         | 60 s  |
| 500 pages | 627          | 13.4 s        | 300 s |

The 500 page case is the regression baseline for this feature: it is the one place a style-bloat regression (a furniture region's `<style>` block repeated once per page instead of once per document, the defect found and fixed during this implementation) would reappear as a large jump in this number or an outright Chromium crash. A future change to the furniture document builder (`src/server/furniture.ts`) or to font embedding should be re-measured against this baseline before being accepted; a regression is a result that approaches or exceeds the 300 s bound, not a small variance from machine load.

## Implementation order, if approved

1. ADR 0053 (regions) and ADR 0054 (optional PDF library peer with the impact analysis and the hyperlink and outline check). Tests first for schema, compile and resolution. Measure the designer cost. Separate commit.
2. Render: screen, print, reserved space, `@page` rules, `auto` measuring. Separate commit.
3. Server: overlay, count check, failure codes. Separate commit.
4. Reference docs, a user guide section, an example, the demographics example as a runnable snippet. Separate commit.

## Decisions for the owner

1. Approve the schema (`page.regions`, `slot`, `show`, `height` `auto`, `gap`).
2. Approve `@cantoo/pdf-lib` as an optional peer of `docstudio/server` (pinned 2.11.1), conditional on the outline and hyperlink check.
3. Accept the `last` region reservation trade-off for the first version.
4. Accept the browser print subset (`all`, `first`).
5. Accept JSON only authoring in the designer for now.
6. Accept that the designer budget may need a further decision after the first slice is measured.
