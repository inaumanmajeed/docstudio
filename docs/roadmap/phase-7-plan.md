# Phase 7 plan: document fidelity and hospital document migration

Branch: `phase/7-fidelity`, created from `0f07fc7` (the 0.2.0 release state plus the `cross-spawn` override, before any website file). Nothing from this phase goes to `main` and nothing is published (permanent requirements 6 and 7). A release needs your explicit authorization.

## Objective

Remove the functional gaps that stop a real hospital document set from running on DocStudio with no compromise, then migrate the EMR module documents. The EMR frontend (React PDF, 14 print hooks, a shared `src/pdf` library of about 22,000 lines) is the reference workload. Success means each EMR document renders from a template and JSON data with the same content, equal or better layout and real Arabic and Urdu text.

## Audit summary

| Need                  | State in 0.2.0                                                                                                                    | Gap                                                                                                                                   |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Arabic and Urdu fonts | Host supplied registry with `unicodeRange`; no font ships (owner-review C2); lossy PDF text layer (C1); Latin digits (C3)         | Bundled fonts, script aware fallback, Arabic-Indic digits, Nastaliq line height, designer font picker                                 |
| Header and footer     | One `page.header` and one `page.footer`, every page (print: table `thead` and `tfoot`; PDF: Chromium header and footer templates) | No first, last, odd, even control; no extra running region such as the EMR demographics block                                         |
| Page numbers          | `pageNumber` with `{n}` and `{total}`                                                                                             | No styles, offset, restart or hide on first; browser print path removes characters outside `A-Za-z0-9 .,:()/-` (`src/render/page.ts`) |
| Images                | `image` node with a fixed asset id in `src`                                                                                       | No data bound `src` (patient photo, signature, per hospital logo); no position, crop or radius                                        |
| Icons                 | None                                                                                                                              | An `icon` node and a picker                                                                                                           |
| QR                    | Node and toolbox entry exist; versions 1 to 10 (213 bytes), error correction M only                                               | Capacity, error correction levels, colours, centre logo, scanner test (C4)                                                            |
| Barcodes              | code128, code39, ean13, 80 characters                                                                                             | More formats                                                                                                                          |
| Form building blocks  | Not audited in detail                                                                                                             | Checkbox and radio nodes, formatted text runs, signature and ruled lines, watermark, first page letterhead, PDF metadata, tagged PDF  |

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

## Workstreams after the gates

| #   | Workstream             | Deliverables                                                                                                                            |
| --- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Fix existing flaws     | Page number sanitizer, repeater `as` alias, a Firefox and Safari smoke test, outstanding register items that are code fixes             |
| 2   | Scripts and fonts      | `docstudio/fonts` (Noto Naskh Arabic, Noto Nastaliq Urdu, OFL), font stacks per script, numbering system option, designer font picker   |
| 3   | Page furniture         | `show` rules on header and footer, extra running regions placed below the header or above the footer                                    |
| 4   | Page numbers           | Style set, start offset, restart per section, hide on first, any text in the format                                                     |
| 5   | Images and icons       | Bound `src`, position, crop, radius; `icon` node with a licensed set and a picker                                                       |
| 6   | QR and barcodes        | Higher capacity, error correction levels, colours, optional centre logo, more formats, scanner test with a reference decoder            |
| 7   | Form and report blocks | Checkbox and radio nodes, formatted text runs, signature and ruled lines, watermark, first page letterhead, PDF metadata and tagged PDF |
| 8   | EMR presets            | Header, footer and information section variants (classic, modern, grid) as importable component templates                               |
| 9   | Migration kit          | Inventory of the EMR documents, a data adapter per document, a visual comparison gate per document                                      |

## Decisions needed from the owner

1. Fonts inside the package: a `docstudio/fonts` subpath adds package size (about 0.7 MB for the two Noto files in the EMR repository). Alternative: fonts stay host supplied.
2. Icon set: Lucide (ISC) is the default; any permissive set is possible.
3. A PDF merge or stamp dependency, if S1 shows it is required.
4. Release: the result is version 0.3.0 with schema 1.1.0 and a migration. Publishing needs explicit authorization.

## Exit criteria

Every workstream has tests, documentation center updates and an ADR where required; `pnpm run verify` passes; each migrated EMR document passes its comparison gate; a completion report with evidence exists; you accept the phase.
