# S3: reference documents on DocStudio 0.2.0

Verdict: PASS WITH LIMITATIONS. Run: `cd validation && npx tsx phase-7/s3-emr-document/run.ts` and `npx tsx phase-7/s3-emr-document/measure-header.ts`. Artifacts (PDFs, PNGs, HTML, `result.json`, `capabilities.json`) are in `$DOCSTUDIO_ARTIFACTS_DIR/phase-7-s3` and `phase-7-s3-header-offset`.

## Question

How close can DocStudio 0.2.0 get to two demanding reference documents (a prescription style document and a discharge summary style document, both from a hospital frontend) using only existing features, and which capabilities are missing? The documents are fixtures. Every finding below is phrased as a domain neutral capability.

## What was built

Two templates with fictional data and a longer variant of each: a letterhead header with logo placeholder and a second language name, an information block of labelled fields, vitals, lists, a medication table with two language instruction text, a footer with printed by and "Page n of N". Rendered with `renderDocument`, printed through Chromium and inspected with pdfjs. Urdu uses the registered Noto fonts from `validation/lib/fonts.ts`.

## Results

| Case              | Pages | Render time | Diagnostics | Header on every page | "Page n of N" | Second language as real text |
| ----------------- | ----- | ----------- | ----------- | -------------------- | ------------- | ---------------------------- |
| prescription      | 2     | 310 ms      | 0           | yes                  | correct       | yes                          |
| prescription-long | 4     | 364 ms      | 0           | yes                  | correct       | yes                          |
| discharge         | 2     | 317 ms      | 0           | yes                  | correct       | yes                          |
| discharge-long    | 5     | 378 ms      | 0           | yes                  | correct       | yes                          |

26 checks: 18 pass. The 8 failures are deliberate capability probes where failure means the capability is absent. The renders were judged by eye on the PNGs; no pixel comparison was done.

## Defects found in 0.2.0

| Id  | Defect                                                                                                                                                                                                                                                                                                                                                                                    | Evidence                                   |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| D1  | On the PDF target the header content starts 5.3 mm below the reserved start, for every margin and height measured (8.5, 15 mm margins; 20, 40 mm heights). A header as tall as its declared height overlaps the first body block with no diagnostic. A hand written Chromium header with no padding is placed the same way, so the cause is a Chromium inset the reserved height ignores. | `measure-header.ts`; offsets 5.3 to 5.4 mm |
| D2  | Browser print removes every character outside `A-Za-z0-9 .,:()/-` from a page number format. A non Latin label is dropped without a diagnostic.                                                                                                                                                                                                                                           | S2 and `src/render/page.ts`                |
| D3  | A table level font size does not reach cell text. Narrow columns then break words (`Subcutaneou` and `s`).                                                                                                                                                                                                                                                                                | Render of the medication table             |
| D4  | A repeater cannot read a plain string item. A list of strings renders `-` unless the data is reshaped to objects.                                                                                                                                                                                                                                                                         | Probe in `run.ts`                          |
| D5  | A bold run followed by normal text in a row of text nodes loses the space between them.                                                                                                                                                                                                                                                                                                   | Render of dose and frequency               |

## Capability matrix

34 rows in `capabilities.json`: 16 SUPPORTED, 5 WORKAROUND, 13 MISSING. Each row names the source file checked and which kinds of document need it. The count column is the number of the 11 sampled reference files that use the feature.

Missing or workaround, ranked:

| Rank | Capability                                            | Status     | Files | Also needed by                           |
| ---- | ----------------------------------------------------- | ---------- | ----- | ---------------------------------------- |
| 1    | Border on selected sides and vertical rules           | MISSING    | 11    | invoice, statement, certificate, receipt |
| 2    | Table wide text size and separator style              | WORKAROUND | 10    | invoice, statement, receipt              |
| 3    | Repeater over plain strings                           | MISSING    | 8     | every list based document                |
| 4    | Header and footer height derived from content         | MISSING    | 8     | invoice, statement, report               |
| 5    | Named running section on chosen pages                 | WORKAROUND | 8     | invoice, statement, receipt              |
| 6    | Interchangeable header, footer and info block presets | WORKAROUND | 8     | invoice, statement, report               |
| 7    | Fonts for non Latin scripts shipped with the package  | MISSING    | 4     | any multilingual document                |
| 8    | Styled run inside a paragraph                         | MISSING    | 4     | invoice, certificate, statement          |
| 9    | Choice group glyph (checkbox, radio)                  | WORKAROUND | 4     | forms, certificates                      |
| 10   | Image source bound to data, including per row         | WORKAROUND | 3     | invoice, label, receipt, certificate     |
| 11   | Page watermark                                        | MISSING    | 1     | invoice, certificate, statement          |
| 12   | Vector icon node                                      | MISSING    | 1     | invoice, label, report                   |
| 13   | Stored formatted content                              | MISSING    | 1     | report, statement                        |
| 14   | Per page-type header and footer rules                 | MISSING    | 0     | invoice, certificate, statement          |
| 15   | Page number styles, offset, restart, hide on first    | MISSING    | 0     | statement, report, certificate           |
| 16   | Page background picture (letterhead, frame art)       | MISSING    | 0     | certificate, invoice, statement          |
| 17   | Text case transform; flowing text columns             | MISSING    | 0     | label, invoice, report                   |

Items 14 to 17 are not used by the sampled files but are standard for general documents, so they stay in the plan.

## Supported and verified

Repeating header and footer; "Page n of N"; second language text as real shaped text with per node direction and font switching; barcode and QR bound to data; tables with repeating header, percent widths and keep together rows; conditional blocks and empty list fallbacks; repeater inside a grid; keep together and forced breaks; named tokens; tagged PDF output (the PDF service enables it by default).

## Consequences

1. Defects D1 to D5 are fixed in workstream 1 with regression tests.
2. D1 is solved structurally by the S1 strategy (furniture drawn as a full page layer), which does not depend on Chromium's header inset. The browser print path still needs the height to come from content.
3. Capability ranks 1 to 6 move into the first implementation wave because the most documents depend on them.
