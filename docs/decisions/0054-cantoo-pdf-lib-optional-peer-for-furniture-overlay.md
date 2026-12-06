# 0054 @cantoo/pdf-lib as an optional peer for the furniture overlay

## Status

Accepted by the owner for phase 7 on 2026-12-06, conditional on the survival check below, which passed.

## Context

ADR 0053 adopts the overlay strategy (spike S1, strategy C) for any `page.regions` rule other than `all`: the body is rendered once by Chromium, a second small Chromium document holds each page's resolved furniture, and the two are merged by loading the body PDF and drawing each furniture page onto the matching body page. This merge needs a PDF library at runtime on the server. `pdf-lib` is MIT licensed but unmaintained since 2022. `@cantoo/pdf-lib` 2.11.1 is a maintained MIT fork (last published 2026-09-15) and produced identical results to `pdf-lib` in the spike.

The owner conditionally approved this peer on one condition: before accepting it, verify that the overlay (load the body PDF, embed the furniture PDF, draw each furniture page over the matching body page, save) preserves hyperlinks, outline and bookmarks, fonts, embedded resources, right to left content, PDF metadata and page dimensions from the body PDF. If hyperlinks or the outline are lost, the instruction was to stop and report before accepting the limitation.

## Verification

`validation/phase-7/s1-page-variants/spike.ts` (`furnitureSurvival`) renders a document with a two entry heading outline (`outline: true`), an internal link, an external link, an embedded image and a `<title>`, with `tagged: true`, then runs it through the same embed and draw path strategy C uses, and inspects both the source and the merged bytes. Recorded in `validation/phase-7/s1-page-variants/FINDINGS.md`:

| Property                 | Source          | After overlay   | Survives |
| ------------------------ | --------------- | --------------- | -------- |
| Document outline entries | 2               | 2               | yes      |
| Link annotations         | 2               | 2               | yes      |
| Embedded image XObjects  | 1               | 1               | yes      |
| Page dimensions (pt)     | 594.96 x 841.92 | 594.96 x 841.92 | yes      |
| PDF metadata title       | set             | identical       | yes      |

Fonts (subset embedding) and Arabic right to left content were already checked for strategy C in the original S1 comparison and both pass. All seven properties the owner named survive the overlay unchanged. Nothing in this check blocks accepting the dependency.

## Decision

1. `@cantoo/pdf-lib`, pinned at `2.11.1`, is an optional peer dependency of `docstudio/server` only. It follows the same pattern as the Playwright peer (ADR 0019 era convention, see `src/server/playwright.ts`): loaded by dynamic import only when a document actually needs the overlay path, never installed implicitly, never added to the package's `dependencies`.
2. Licence: MIT. Its direct dependencies are `culori` (MIT), `fflate` (MIT), `node-html-better-parser` (MIT) and `tslib` (0BSD), all on the permitted licence list.
3. Published size is about 26 MB unpacked (sources, two module formats, type declarations), paid only by a host that installs the optional peer. Nothing is added to the `docstudio` tarball, to its runtime `dependencies`, or to any browser bundle, including the designer; the published package's runtime dependency count stays at one.
4. If the peer is not installed and a document needs the overlay path, the job fails with `PDF_FURNITURE_UNAVAILABLE` naming the missing peer. It is never silently ignored and the job never falls back to an incorrect render.
5. If the furniture PDF's page count does not match the body PDF's page count, the job fails with `PDF_FURNITURE_MISMATCH` rather than merging mismatched pages.

## Consequences

- Documents that only use `page.header`, `page.footer` and `page.regions` entries with `show: all` never load `@cantoo/pdf-lib` and are unaffected by this decision.
- The overlay path does one extra small Chromium layout pass (the furniture document) and one PDF load, embed and save per PDF job that uses a non `all` rule; spike S1 measured 1.9 s at 91 pages for this combined cost.
- `src/server/package.json` (or the root manifest's peer dependency section for the `server` entry point, whichever `packaging.md` designates) records `@cantoo/pdf-lib` as an optional peer, matching the `playwright` entry already there.
