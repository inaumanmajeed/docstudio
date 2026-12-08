# 0063 Watermark

## Status

Accepted by the owner for phase 7 on 2026-12-08 as capability 7 part C, under schema 1.1.0 (ADR 0050), conditional on the spike in `docs/roadmap/phase-7-report-blocks-design.md` part C. That spike (`validation/phase-7/w1-watermark-repeat`) passed, confirming the mechanism below.

## Context

A document commonly needs a draft, confidential or sample marking repeated on every page, the same idea `page.header`/`page.footer` already solve for "content that must appear on every page without the author repeating it." Unlike header and footer, which can carry arbitrary rich content and conditional per-page rules (`page.regions`, ADR 0053/0054) and are therefore composed server-side, a watermark is the same on every page with no per-page condition, so it does not need that mechanism's reason for existing.

## Decision

1. A single `position: fixed` CSS element, reusing the existing text-run and style pipeline, not the furniture/overlay mechanism. The CSS Paged Media specification repeats a fixed-position element on every printed page; this was verified against a real multi-page document through the one server PDF path this project uses (Playwright `page.pdf()`), not assumed. Evidence: `validation/phase-7/w1-watermark-repeat/FINDINGS.md`, and a permanent regression test, `tests/pdf/pdf.test.ts`'s `watermark` suite, asserting the text on every page of a real compiled, rendered and Chromium-printed document.
2. A new optional `watermark` on `Template.page` (`PageFurniture`), a sibling of `header`/`footer`: `{ text, opacity?, rotate?, style? }`. `text` is an array of expressions, the same shape as `text.content`, including a styled run (capability 7 part A, ADR 0062). `opacity` (0 to 1, default 0.12) and `rotate` (-360 to 360 degrees, default -30) are plain numbers. `style` is the same `Style` object every node already accepts.
3. `text` compiles and binds exactly like `text.content`: resolved through `textRuns`, the same function, with the same missing-data policy. `style`, when set, resolves through the same style resolver every other per-item style (table cell, field list label/value style) already uses. The RDT gains a top-level, sibling-to-`header`/`footer`/`regions` field, `watermark?: { runs, opacity, rotate, style? }`, present only when the template declared one; `opacity` and `rotate` are always resolved to a number in the RDT (defaulted at compile time if the template did not set them).
4. Rendering draws one `<div>` once, with `position:fixed`, centred, with `opacity`, `transform:rotate(...)` and the resolved style, reused verbatim across `screen`, `print` and the two PDF rendering branches (native Playwright header/footer templates, and the conditional-region overlay path) by including it once in the shared body content string. No per-target branching, no PDF furniture overlay involvement, no page-number-dependent resolution.

## Consequences

- Schema 1.0.0 documents and 1.1.0 documents without `page.watermark` are unaffected; the four pinned reference documents stay byte-identical.
- No new diagnostic codes: `UNSAFE_STYLE_VALUE` (a rejected style property), `SCOPE_VIOLATION` and `MISSING_DATA` (bound text) are existing codes, reused exactly as `text.content` and table/field-list per-item styles already use them.
- A watermark that must change or disappear on specific pages is not supported; that remains `page.regions`' role. This is a stated limitation, not an oversight: provisioning for it would have required the expensive overlay mechanism for a case this capability does not describe.
- The browser print fallback's cross-browser behaviour for a fixed-position element across many pages (beyond the one path this project's own tests exercise, Chromium via Playwright) is not separately verified here; it is documented as an open item in the user guide only if evidence later shows a problem, not assumed to be broken.
- Measured package check cost (schema, compile and render together, no separate render-only step needed): see the docs commit that follows this one for the real numbers against the ADR 0060 pool.
