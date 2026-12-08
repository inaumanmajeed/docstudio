# W1: does a position:fixed element repeat on every printed PDF page

Verdict: PASS. Run: `cd validation && npx tsx phase-7/w1-watermark-repeat/run.ts`. Real Chromium via Playwright, a 6 page document with one `position:fixed` marker in the body, rotated `-30deg`, `opacity:0.12`, rendered once through `page.pdf({ preferCSSPageSize: true, printBackground: true })`, read back with `pdfjs-dist`.

| Check                                                   | Result |
| ------------------------------------------------------- | ------ |
| Produces the expected page count (6)                    | PASS   |
| Watermark text extracted on page 1                      | PASS   |
| Watermark text extracted on page 3 (middle)             | PASS   |
| Watermark text extracted on page 6 (last)               | PASS   |
| Body content for each checked page present alongside it | PASS   |

Conclusion for `docs/roadmap/phase-7-report-blocks-design.md` part C: Chromium's PDF output repeats a single `position: fixed` element, with its rotation and opacity intact, on every page of a real multi-page document through the one server PDF path this project uses (Playwright `page.pdf()`). This confirms the cheap mechanism (one render branch, reusing the existing text-run and style pipeline) is sufficient for an always-on watermark; the furniture/overlay mechanism (ADR 0053/0054), built specifically for per-page conditional content, is not needed for this feature.

One implementation detail this spike surfaced: a naive CSS reset is required (`*{margin:0;box-sizing:border-box}`). The first attempt at this spike, without that reset, let the browser's default `<p>`/body margins push section heights past the intended one-page-per-section budget and doubled the page count to 12; this is a test-harness detail, not a finding about the watermark mechanism itself, and the real renderer's existing page-box CSS (`src/render/page.ts`) already resets margins the same way.
