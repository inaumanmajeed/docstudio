# Phase 7 plan: document fidelity and hospital document migration

Branch: `phase/7-fidelity`, created from `0f07fc7` (the 0.2.0 release state plus the `cross-spawn` override, before any website file). Nothing from this phase goes to `main` and nothing is published (permanent requirements 6 and 7). A release needs your explicit authorization.

## Objective

Make DocStudio a complete, general document engine: remove the functional gaps that stop demanding real world document sets (invoices, statements, certificates, labels, reports, clinical records) from running on it with no compromise. A hospital EMR frontend (React PDF, 14 print hooks, a shared `src/pdf` library of about 22,000 lines) is the first reference workload, and its documents are migrated to prove the result. The product stays domain neutral: the EMR drives requirements but never shapes the package.

## Generality rule

- Nothing in `core`, `render`, `designer` or any new subpath may name or assume a domain. Terms such as patient, hospital, invoice or order do not appear in the API, schema, defaults, messages or documentation of the package.
- Every capability is specified as a neutral feature (for example a named running section, a page rule, a bound image source) and must be demonstrated by at least two unrelated document types before it is accepted, one of them not medical.
- Domain content lives only in fixtures and examples. The EMR migration kit (inventory, data adapters, comparison gate) lives under `examples/` as a private consumer, never under `src/`.
- Presets that ship in the package are generic page furniture and information block layouts, described by structure (for example a three column header or a two column key and value block).

## Audit summary

| Need                  | State in 0.2.0                                                                                                                    | Gap                                                                                                                                           |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Arabic and Urdu fonts | Host supplied registry with `unicodeRange`; no font ships (owner-review C2); lossy PDF text layer (C1); Latin digits (C3)         | Bundled fonts, script aware fallback, Arabic-Indic digits, Nastaliq line height, designer font picker                                         |
| Header and footer     | One `page.header` and one `page.footer`, every page (print: table `thead` and `tfoot`; PDF: Chromium header and footer templates) | No first, last, odd, even control; no extra running region below the header or above the footer (a repeated key and value block, for example) |
| Page numbers          | `pageNumber` with `{n}` and `{total}`                                                                                             | No styles, offset, restart or hide on first; browser print path removes characters outside `A-Za-z0-9 .,:()/-` (`src/render/page.ts`)         |
| Images                | `image` node with a fixed asset id in `src`                                                                                       | No data bound `src` (patient photo, signature, per hospital logo); no position, crop or radius                                                |
| Icons                 | None                                                                                                                              | An `icon` node and a picker                                                                                                                   |
| QR                    | Node and toolbox entry exist; versions 1 to 10 (213 bytes), error correction M only                                               | Capacity, error correction levels, colours, centre logo, scanner test (C4)                                                                    |
| Barcodes              | code128, code39, ean13, 80 characters                                                                                             | More formats                                                                                                                                  |
| Form building blocks  | Not audited in detail                                                                                                             | Checkbox and radio nodes, formatted text runs, signature and ruled lines, watermark, first page letterhead, PDF metadata, tagged PDF          |

## Constraints

- A schema change needs an ADR and a version bump with a migration (owner-review C9). The plan keeps every change additive: 1.0.0 to 1.1.0, old templates stay valid.
- One package and one runtime dependency. Fonts, icons and presets are subpaths of `docstudio`, each needing an ADR. A PDF merge or stamp library needs an ADR.
- No own pagination or layout engine. Per page variants come from Chromium or a post process on its output.
- Browser print remains a limited fallback. Where a feature works only on the server PDF path, the documentation says so.
- Arabic and Urdu text quality is not traded away. If the lossy text layer is a Chromium property that cannot be fixed, that is reported as a finding.

## Gate spikes (evidence before design)

Each spike lives in `validation/phase-7/`, is temporary, and ends with PASS, PASS WITH LIMITATIONS, FAIL or BLOCKED backed by an artifact.

| Gate | Question                                                                                                    | Method                                                                                                                                                      |
| ---- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1   | Can header and footer vary per page (first, last, odd, even, all) with correct page numbers?                | Compare margin boxes with `@page :first :left :right`, several `page.pdf` calls with `pageRanges` and different templates, and stamping onto a finished PDF |
| S2   | Is the Arabic and Urdu text layer fixable, and does the browser print path lose non ASCII page number text? | Extract text from Naskh and Nastaliq PDFs with and without font features; run the print path with an Arabic page number format                              |
| S3   | How close can DocStudio get to an EMR style document with real data, and which features are missing?        | Build a prescription like template from the EMR structure, render it, rasterize it and list every missing capability                                        |

## Gate results

Evidence lives in `validation/phase-7/s1-page-variants`, `s2-script-text` and `s3-emr-document` (each with a `FINDINGS.md`).

| Gate | Verdict               | Result                                                                                                                                                                                                                                                                                                                           |
| ---- | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1   | PASS WITH LIMITATIONS | Per page header and footer variants work on the PDF path by rendering the body, drawing the furniture as a full page layer and overlaying it. 1.9 s at 91 pages, tags preserved. Chromium margin boxes alone cannot do a last page rule or block content, and one call per page is too slow. Needs an optional PDF library peer. |
| S2   | FAIL                  | The Arabic and Urdu text layer is lossy and no CSS or PDF option fixes it (up to 55% of Nastaliq glyphs extract as U+0000). Also found: the print path drops non Latin page number text, the PDF path does not draw an Arabic footer unless its face is preloaded, and the schema cannot select a numbering system.              |
| S2b  | PASS                  | Font choice decides the text layer. Amiri (OFL) gives a nearly complete text layer for Arabic and Urdu Naskh; Noto Naskh cannot be fixed because dotted letters are built from a dotless shape plus separate dot glyphs. Evidence in `validation/phase-7/s2b-font-coverage`.                                                     |
| S3   | PASS WITH LIMITATIONS | Both reference documents render with zero diagnostics, correct page numbers and real second language text. Five defects and 17 missing or workaround capabilities were measured and ranked, each also needed by non medical documents.                                                                                           |

Decisions taken from the gates:

1. Per page furniture follows the S1 overlay strategy on the PDF service and the margin box strategy on browser print. The documentation states the support matrix per target.
2. The PDF library is `@cantoo/pdf-lib` (MIT, maintained), an optional peer of `docstudio/server` like Playwright. It needs an ADR. The unmaintained `pdf-lib` is not used.
3. The text layer is solved by font choice, not by a repair step. Gate S2b measured six OFL fonts: Amiri reads back at 0.94 to 0.97 word recall for Arabic and Urdu with no unmapped glyphs, against 0.24 to 0.28 (pdfjs) for Noto Naskh. The repair idea is retired. Noto Nastaliq keeps a poor text layer and is documented as appearance only.
4. Defects found: D1 header inset (solved by the furniture layer, still needs a margin allowance in browser print), D2 print path sanitizer, D3 table font size, D4 repeater over strings, D5 lost space between runs, plus the font preload gap and the locale pattern. All are workstream 1.

## First wave of capabilities (ranked by use in the reference workload)

Border on selected sides, table wide text and separator style, repeater over strings, header and footer height from content, named running sections with page rules, generic presets, bundled script fonts, styled runs. Then bound images, choice glyphs, watermark, icons, stored rich text, page number styles, page background picture, text transform and flowing columns.

## Workstreams after the gates

| #   | Workstream             | Deliverables                                                                                                                                                                                |
| --- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Fix existing flaws     | D1 to D5, the font preload gap on the PDF path, the locale pattern, repeater `as` alias, a Firefox and Safari smoke test                                                                    |
| 2   | Scripts and fonts      | `docstudio/fonts` (Amiri as the default Arabic and Urdu Naskh face, Noto Nastaliq Urdu as an appearance option, OFL), font stacks per script, numbering system option, designer font picker |
| 3   | Page furniture         | `show` rules on header and footer, extra running regions placed below the header or above the footer                                                                                        |
| 4   | Page numbers           | Style set, start offset, restart per section, hide on first, any text in the format                                                                                                         |
| 5   | Images and icons       | Bound `src`, position, crop, radius; `icon` node with a licensed set and a picker                                                                                                           |
| 6   | QR and barcodes        | Higher capacity, error correction levels, colours, optional centre logo, more formats, scanner test with a reference decoder                                                                |
| 7   | Form and report blocks | Checkbox and radio nodes, formatted text runs, signature and ruled lines, watermark, first page letterhead, PDF metadata and tagged PDF                                                     |
| 8   | Generic presets        | Header, footer and key and value block layouts (classic, modern, grid) as importable component templates, domain neutral                                                                    |
| 9   | Reference migration    | Under `examples/`: inventory of the EMR documents, a data adapter per document, a visual comparison gate per document                                                                       |

## Decisions needed from the owner

1. Fonts inside the package: a `docstudio/fonts` subpath adds package size (about 0.7 MB for the two Noto files in the EMR repository). Alternative: fonts stay host supplied.
2. Icon set: Lucide (ISC) is the default; any permissive set is possible.
3. The optional peer `@cantoo/pdf-lib` for page furniture (S1).
4. The Arabic and Urdu text layer: answered by S2b. The remaining choice is how Amiri reaches users: bundled in `docstudio/fonts` (about 128 KB per weight) or as an optional peer `@fontsource/amiri`.
5. Release: the result is version 0.3.0 with schema 1.1.0 and a migration. Publishing needs explicit authorization.

## Exit criteria

Every workstream has tests, documentation center updates and an ADR where required; `pnpm run verify` passes; each migrated EMR document passes its comparison gate; a completion report with evidence exists; you accept the phase.

## Outcome

This section records what happened against the exit criteria above without rewriting them. Four of the five criteria were met: every delivered workstream has tests, documentation center updates and an ADR where one applied; `pnpm run verify` passes; `phase-7-report.md` is a completion report with evidence; you accepted the phase on that basis. The fifth, each migrated EMR document passing its comparison gate, was not met: EMR reference migration (workstream 9) was never started on this branch.

You accepted phase 7 as complete for its approved document-fidelity capability scope (the flaw register and the nine capabilities in `phase-7-report.md`) and moved the unmet EMR migration criterion out of this phase rather than carrying it as an open item. That work is scoped separately in `phase-8-emr-migration-plan.md`, not started, and requires its own authorization before any work begins.
