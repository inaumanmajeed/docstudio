# 0003: Pagination, headers, footers and parity

Status: accepted

## Context

Gates G1, G3 and G4 tested whether Chromium alone can paginate, repeat table headers, produce headers and footers with `Page X of Y`, and match the designer preview. Evidence: `docs/validation/phase-0-report.md` and `validation/artifacts/g1-pagination`, `g3-header-footer`, `g4-parity`. Chromium 159.0.8154.6 via Playwright 1.65.1.

## Decision

- Pagination is delegated to Chromium. Paged.js is not adopted. A 500 row table with long rows, keep-together blocks, a forced break, and `Page X of Y` paginated correctly (G1), and a 5000 row table rendered 365 pages in about 3.5 seconds.
- The `pdf` target renders header and footer subtrees to self-contained HTML passed to Chromium's `headerTemplate` and `footerTemplate`, with page numbers through the `pageNumber` and `totalPages` classes. Fonts are embedded with `@font-face` data URIs inside the template, and every family used there must also be loaded by the main document (a hidden preload element or `document.fonts.load`), otherwise Chromium falls back to a system font.
- The `print` target uses an in-flow `thead` and `tfoot` repeat for header and footer content, and `@page` margin boxes for page numbers where the browser supports them (supported in Chromium 159). Page numbers are omitted where unsupported.
- `position: fixed` headers positioned into the margin area are not used: nothing is painted there in print.
- Rows are `break-inside: avoid` by default. A row taller than a page is split by the engine and cannot be prevented; the compiler emits a diagnostic hint for unbounded long cells.
- Preview and PDF share the HTML renderer. Parity means identical line breaks and block positions within one CSS pixel (0.75 pt). Cross-rasterizer pixel comparison (screen raster versus the PDF rasterized by pdf.js) is informational with a calibrated tolerance; automated regression compares PDF rasters from the same rasterizer, which were identical.
- Chromium's A4 page measures 594.96 x 841.92 pt (portrait) and 297.01 x 209.89 mm (landscape), within 0.12 mm of nominal.

## Consequences

The renderer needs target-specific header and footer emission and a font preload step in the PDF service. The designer cannot show true pagination, only estimated break lines; PDF preview is authoritative. Raster regression baselines must come from a pinned Chromium, Playwright and font set.
