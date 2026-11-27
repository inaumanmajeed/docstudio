# Phase 2 implementation plan: renderer and PDF

Branch: `phase/2-renderer-pdf`, advanced by fast-forward from the accepted `phase/1-core`. Scope: `src/render`, `src/pdf` and `src/server` with the entry points `docstudio/render`, `docstudio/pdf` and `docstudio/server` (the root entry re-exports core and render). Nothing from this phase goes to `main` (ADR 0007). Estimated 4 weeks for 2 to 3 engineers.

## Objective

Turn a Resolved Document Tree (the output of `compile`) into HTML and CSS for three targets (`screen`, `print`, `pdf`) and into a PDF through a server-side Chromium service, with a browser-safe client. HTML and CSS are canonical; Chromium does pagination (ADR 0003). No designer, no new layout engine, no template changes.

## In scope

| Area                   | Deliverable                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Renderer (`render`)    | Pure function from RDT and options to a complete HTML document string. No DOM, no Node APIs, no React. Escapes all text and attributes, serializes only whitelisted style properties with validated values, emits no raw HTML, no `url()` in CSS, no scripts                                                                                                |
| Node rendering         | Text with `<bdi>` isolation of bound runs, images through an asset resolver port, dividers, shapes, stack, row, grid and fixed regions (absolute frames only inside fixed), tables with repeating header, footer rows, spans, zebra, row break control and empty text, page numbers                                                                         |
| Page and fonts         | `@page` size and margins, background, direction, a font registry producing `@font-face` rules from host-supplied font data, bundled-font policy (OFL only)                                                                                                                                                                                                  |
| Targets                | `screen`, `print` (in-flow header and footer repeat, `@page` margin boxes) and `pdf` (self-contained header and footer templates for Chromium, page number classes) per ADR 0003                                                                                                                                                                            |
| Right to left          | Logical CSS properties, direction on page, section and node, `<bdi>` for bound values, Naskh as default Urdu font and Nastaliq opt-in with line height at least 2.0 (ADR 0004)                                                                                                                                                                              |
| PDF client (`pdf`)     | Browser-safe request and response types, request validation, a client that takes an injected `fetch`, job options (format, margins, background, timeout), error mapping. Never imports Playwright or Node built-ins                                                                                                                                         |
| PDF service (`server`) | Node-only service around Playwright: one long-lived browser, a new context per job, concurrency limit, bounded queue, per-job timeout, periodic recycling, font preload in the main document, restrictive content security policy, request interception allowing only `data:` and resolved assets, non-root friendly, no files written, no payloads in logs |
| Asset resolution       | `AssetResolver` port: asset identifiers resolve to bytes or allowlisted `https` URLs; SSRF protection (private ranges blocked) for remote fetches; image size limits                                                                                                                                                                                        |
| Tests                  | Renderer unit and golden HTML tests; security tests for each defence; PDF tests in pinned Chromium with bundled fonts (page count, extracted text order, font embedding, raster comparison with a documented tolerance); RTL cases for every text, alignment and table feature; browser-safe import checks                                                  |
| Investigation          | Arabic and Urdu PDF text layer (`tagged` and `outline` options), per the Phase 0 acceptance qualification: report findings, do not claim it solved without evidence                                                                                                                                                                                         |
| Packaging and docs     | Subpath exports verified by `package:check` (server has a `node` target and a `null` default), optional peer `playwright`, reference docs, ADRs, security review notes, completion report                                                                                                                                                                   |

## Out of scope

Designer (Phase 3), binding and table editors (Phase 4), component lifecycle (Phase 5), host integration and release (Phase 6), our own pagination or layout engine, rich text, charts, merged cells, nested tables, font subsetting beyond what Chromium does, text expression syntax, any change to the template schema or the RDT contract without an ADR.

## Public API (planned)

```
render(rdt, { target, assets?, fonts?, title?, lang? }) -> { html, diagnostics }
createFontRegistry(...) / registerFont(...)
validatePdfRequest(input) -> { request, diagnostics }
createPdfClient({ endpoint, fetch }) -> { render(request) }
createPdfService({ browser, limits, assets, fonts }) -> { render(request), close() }
```

All render and client functions are synchronous or promise-returning pure code with no global state. The service owns the only long-lived resources.

## Milestones

| #   | Milestone                                                                                                                                                                                                                              | Depends on |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| R1  | Render foundations: escaping, style serializer with whitelisted properties and validated values, id and class naming, document skeleton, security tests                                                                                | Phase 1    |
| R2  | Node rendering: text and runs, images and the asset port, dividers, shapes, stack, row, grid, fixed, section, page numbers                                                                                                             | R1         |
| R3  | Tables: header repeat, footer rows with spans, zebra, row break, empty text, long cell hints                                                                                                                                           | R2         |
| R4  | Page, targets and fonts: `@page`, background, header and footer per target, font registry and `@font-face`, right to left and logical properties                                                                                       | R2, R3     |
| R5  | PDF client and request contract in `pdf`, request validation, error mapping                                                                                                                                                            | R4         |
| R6  | PDF service in `server`: browser lifecycle, contexts, queue and limits, CSP, request interception, asset resolver with SSRF protection, font preload                                                                                   | R4, R5     |
| R7  | PDF tests and golden documents: the four Phase 1 reference documents rendered to HTML and PDF, page count, text order, font embedding, raster comparison, RTL cases, 5,000 row pagination, preview and PDF parity within one CSS pixel | R6         |
| R8  | Arabic and Urdu text-layer investigation, performance and load, packaging check, security review notes, documentation, completion report                                                                                               | R7         |

Each milestone follows the same process as Phase 1: acceptance criteria written into this plan first, implementation with tests, benchmarks and budget tests where relevant, reference documentation and an ADR when a decision warrants one, a milestone report, `pnpm run verify`, commits in logical groups, a push, green Linux CI recorded in the report, then the next milestone.

## Phase acceptance criteria

1. **Pure renderer.** Rendering the same RDT and options 100 times gives byte-identical HTML. The render module has no DOM, Node or Playwright imports, and the root entry still contains no Node built-ins.
2. **Injection safety.** Hostile text, attribute values, style values, asset identifiers and font data cannot produce markup, scripts, `url()` references, `@import` or unescaped output. Each defence has a test.
3. **All node kinds.** Every RDT node kind renders for every target, with an RTL case for each feature that touches text, alignment or tables.
4. **Pagination.** A 500 row table paginates with repeated headers and a `Page X of Y` footer; a 5,000 row table renders within the Phase 0 measurement (365 pages order of magnitude) inside the budget; rows are not split unless taller than a page.
5. **Targets.** `screen`, `print` and `pdf` outputs follow ADR 0003, including header and footer behaviour and page numbers.
6. **Fonts.** Only registered, OFL-licensed or host-supplied fonts are used; fonts used in header and footer are preloaded; PDFs embed the fonts they use.
7. **Parity.** Preview HTML and PDF agree on line breaks and block positions within one CSS pixel for the reference documents.
8. **PDF service safety.** Concurrency and queue limits, per-job timeouts, restrictive CSP, request interception, no file writes, no payload logging, SSRF protection and image size limits are each tested; the service recovers from a crashed page and a timed-out job.
9. **PDF tests.** Page count, extracted text order, font embedding and raster comparison with a documented tolerance for the four reference documents.
10. **Arabic and Urdu.** The text-layer investigation is reported with evidence; limitations that remain are stated, not hidden.
11. **Packaging.** `pnpm run package:check` passes; `docstudio/pdf` is browser safe; `docstudio/server` resolves only under Node; Playwright stays an optional peer; Chromium is never bundled; the core size budget still holds and the render entry has its own recorded budget.
12. **Governance.** `pnpm run verify` and Linux CI pass; no comments; no em dashes; ADRs for material decisions; completion report with real evidence.

## Risks and decisions to confirm

- **Fonts.** Fonts must be bundled for deterministic output, but the published package has no runtime dependencies and should stay small. Proposed: the package ships no font files; hosts supply font data through the registry, tests and the validation workspace use pinned OFL fonts (Noto Sans, Noto Naskh Arabic), and the docs say how to register them.
- **Chromium version.** PDF tests pin a Playwright and Chromium version in the validation workspace and CI, as in Phase 0.
- **CI runtime.** PDF tests need Chromium on the CI runner; Phase 0 already runs Playwright there.
- **Raster comparison.** Pixel comparison between rasterizers is unreliable (Phase 0 finding); the plan uses same-rasterizer comparison with a tolerance and layout measurements for parity.
- **Arabic and Urdu text layer.** Known lossy in Phase 0; the investigation may end with documented limits rather than a fix.

## Milestone acceptance

All eight milestones are built in one run on explicit instruction; each is committed separately with its tests, documentation and report, and CI is checked at the end of each.

| #   | Criteria                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | HTML and attribute escaping with control character removal; validators for colors, font families, lengths, sizes and tracks; a style serializer that emits only whitelisted properties with validated values, logical sides for padding and margin, and reports rejected properties; a deduplicating class registry (no inline styles); a document skeleton with validated language and direction; an RDT guard that turns malformed input into `INVALID_RDT`; security tests for each defence; ADR 0018 on units, logical sides and the whitelist |
| R2  | Every non-table node kind renders: text with bound run isolation, images through an `AssetResolver` port with size and type limits, dividers, shapes, stack, row, grid, fixed regions with frames, sections, page number placeholders, QR codes and the three barcode formats generated as SVG without dependencies; diagnostics for rejected styles and assets                                                                                                                                                                                    |
| R3  | Tables: a real `table` with repeating header group, footer rows with spans, zebra, row break control, column widths and alignment, empty text, bound cell isolation, long-cell hint                                                                                                                                                                                                                                                                                                                                                                |
| R4  | `@page` size and margins, background, direction, target-specific header and footer (screen in place, print with in-flow repeat and margin boxes, pdf with self-contained templates and margins reserved), font registry with `@font-face` from host data and rejection of unsafe font data, RTL behaviour                                                                                                                                                                                                                                          |
| R5  | The `pdf` module: request and response contract, validation with limits, a client with injected `fetch`, error mapping; browser-safe                                                                                                                                                                                                                                                                                                                                                                                                               |
| R6  | The `server` module: a PDF service with an injected browser launcher, one long-lived browser, a context per job, concurrency and queue limits, per-job timeout, recycling, restrictive CSP, request interception, asset resolver with SSRF protection and size limits, font preload, no disk writes, no payload logging, crash and timeout recovery                                                                                                                                                                                                |
| R7  | PDF tests in pinned Chromium with bundled fonts for the four reference documents: page count, text order, font embedding, raster comparison with a documented tolerance, RTL cases, 500 and 5,000 row pagination, preview and PDF parity                                                                                                                                                                                                                                                                                                           |
| R8  | Arabic and Urdu text-layer investigation with evidence, performance and load results, packaging check with a render size budget, security review notes, documentation and the Phase 2 completion report                                                                                                                                                                                                                                                                                                                                            |
