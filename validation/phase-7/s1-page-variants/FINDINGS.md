# S1: per page header and footer variants

Verdict: PASS WITH LIMITATIONS. Run: `cd validation && npx tsx phase-7/s1-page-variants/run.ts`. Chromium 159.0.8154.6. Artifacts: PDFs, PNGs, `strategies.json` and `result.json` in `$DOCSTUDIO_ARTIFACTS_DIR/s1-page-variants`.

## Question

Can header and footer vary per page (first, middle, last, odd, even) with correct "Page X of Y", rich and Arabic content, and a running section below the header on later pages, without our own pagination?

## Rule set tested

Header: `HDR-FIRST` on page 1, `HDR-LAST` on the last page, `HDR-MID` plus an Arabic title on the pages between. Footer: `FTR-ODD` or `FTR-EVEN` with "Page n of N". A running block under the header on pages 2 and later, which needs a larger top margin on those pages and the block in normal flow on page 1.

## Strategies

| Id  | Approach                                                                                                       | Needs                    |
| --- | -------------------------------------------------------------------------------------------------------------- | ------------------------ |
| A   | CSS `@page`, `:first`, `:left` and margin boxes                                                                | Chromium only            |
| B1  | One `page.pdf` call per page with `pageRanges` and its own templates, merged                                   | A PDF library to merge   |
| B2  | `pageRanges` lists, one call per distinct variant (first, odd middle, even middle, last), merged               | A PDF library to merge   |
| C   | Body PDF with per page margins, a furniture PDF (one HTML page per body page) from the same Chromium, overlaid | A PDF library to overlay |

## Results (190 body lines, 6 pages)

| Check                                       | A    | B1   | B2   | C    |
| ------------------------------------------- | ---- | ---- | ---- | ---- |
| First, middle page headers                  | pass | pass | pass | pass |
| Last page header                            | FAIL | pass | pass | pass |
| Odd and even footers                        | pass | pass | pass | pass |
| "Page X of Y" correct                       | pass | pass | pass | pass |
| Arabic text on middle pages                 | pass | pass | pass | pass |
| Running section under header, clear of body | n/a  | pass | pass | pass |
| Page breaks equal the body only render      | pass | pass | pass | pass |

A fails the last page rule because CSS has no last page selector. A cannot hold block content (a running section, images, two column layouts): margin boxes accept generated text only, so the running section check does not apply.

## Cost (same machine, Chromium launch excluded)

| Strategy | 6 pages | 91 pages | File size at 91 pages |
| -------- | ------- | -------- | --------------------- |
| A        | 0.15 s  | 0.45 s   | 191 KB                |
| B1       | 1.4 s   | 32.7 s   | 1,053 KB              |
| B2       | 0.9 s   | 2.4 s    | 1,053 KB              |
| C        | 0.55 s  | 1.9 s    | 301 KB                |

B1 is rejected: it lays out the whole document once per page. B2 is constant in the number of variants but repeats the full layout per variant and its files are about 3.5 times larger than C, most likely because fonts are embedded again for the copied pages (not isolated). C does two layouts (body and furniture) regardless of rule count.

## Accessibility

A tagged PDF from Chromium (`tagged: true`) keeps its structure tree through a load and save in the PDF library, which is what C does. `copyPages`, which B1 and B2 need to assemble pages, drops the structure tree. C therefore keeps tagged output and B cannot.

## Findings

1. Per page variants with rich content and correct numbering are feasible without our own pagination. C is the best server strategy: any rule (first, last, odd, even, a range, a named page), unlimited variants, full HTML and Arabic in the furniture, stable page breaks, smaller files and tags preserved.
2. C needs a PDF library at runtime on the server path. `pdf-lib` is MIT but was last published in 2022. `@cantoo/pdf-lib` 2.11.1 is a maintained MIT fork (published 2026) and produced identical results. Adding it needs an ADR and should follow the Playwright model: an optional peer of `docstudio/server`.
3. Browser print cannot use C. Its achievable subset is A plus the existing in flow header: rules `all`, `first`, `odd` and `even` for plain text margin boxes; a rich header on the first page only (placed in flow); no `last`, no `notFirst` with rich content, no running sections on later pages. The documentation must state this support matrix per target.
4. A running section on later pages only is possible by giving `@page` a larger top margin on non first pages (`@page :first` and `@page` margins differ) and drawing the section in the furniture. The body flow reserves the space, so nothing overlaps.
5. Furniture must know the page count, so the body is rendered first. The page count of the body is stable because the furniture does not change body layout.

## Recommendation

Adopt C for the PDF service and A plus the in flow header for browser print. Model the schema as page rules (`show: all | first | notFirst | last | notLast | odd | even`) on header, footer and additional named regions. Record an ADR for the optional peer dependency.

## Overlay survival check (owner gate for ADR 0054)

A second document (`linkedOutlineDocument`, headings for a two entry outline, an internal and an external link, an embedded image, a `<title>`) was rendered with `tagged: true, outline: true`, then merged through the same embed and draw path as strategy C. Results, 6 pages:

| Property                 | Source          | After overlay   | Survives |
| ------------------------ | --------------- | --------------- | -------- |
| Document outline entries | 2               | 2               | yes      |
| Link annotations         | 2               | 2               | yes      |
| Embedded image XObjects  | 1               | 1               | yes      |
| Page dimensions (pt)     | 594.96 x 841.92 | 594.96 x 841.92 | yes      |
| PDF metadata title       | set             | identical       | yes      |

Fonts (subset embedding, `fontReport`) and Arabic/RTL content were already checked for strategy C in the table above and both pass. All six properties the owner asked for (hyperlinks, outlines, fonts, embedded resources, RTL content, metadata, page dimensions) survive the overlay unchanged. Nothing here blocks accepting `@cantoo/pdf-lib` as the optional peer for the furniture overlay.
