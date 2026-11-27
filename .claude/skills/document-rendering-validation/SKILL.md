---
name: document-rendering-validation
description: Validate visual and technical rendering of documents: page size, margins, pagination, repeating headers, page breaks, long text, fonts, right-to-left text, fixed positioning, and preview/PDF parity. Use when changing render output or evaluating rendering behaviour.
---

# Document rendering validation

Use the shared helpers in `validation/lib/` (PDF text extraction, font listing, rasterization, comparison).

Checklist:

1. Page size and margins: assert the PDF page dimensions in points match the requested size; measure content box offsets.
2. Pagination: assert page count, that a repeated table header appears on each page, that keep-together blocks are not split, and that long rows behave per policy.
3. Header and footer: assert text and `Page X of Y` on every page.
4. Fonts: assert every font used is embedded and that no fallback font appears. Text must not render as missing-glyph boxes.
5. Right-to-left: assert logical text order from extraction, correct alignment, mirrored table column order, numerals and punctuation in mixed-direction runs.
6. Fixed layout: measure element positions in the PDF against the template within +/- 0.5 mm.
7. Parity: rasterize the preview HTML and the PDF page at the same resolution, compare with `pixelmatch`, record the tolerance and the diff image.
8. Save evidence (PDFs, PNGs, JSON measurements) under `validation/artifacts/` and reference it from the report.

Rendering runs in the pinned Chromium with bundled fonts only. Never depend on system fonts.
