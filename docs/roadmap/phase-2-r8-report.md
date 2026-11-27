# Phase 2, R8 report: investigation, performance, packaging and security

Branch `phase/2-renderer-pdf`. References: `docs/validation/phase-2-security-review.md`, ADR 0019, `docs/roadmap/phase-2-report.md`.

## Result

| Criterion                                | Result                            | Evidence                                                                      |
| ---------------------------------------- | --------------------------------- | ----------------------------------------------------------------------------- |
| Arabic and Urdu text layer investigation | Pass (limitation remains, stated) | `tests/pdf/text-layer.test.ts` and the findings below                         |
| Performance and load                     | Pass                              | `pnpm run bench:pdf`, results below                                           |
| Packaging                                | Pass                              | `package:check` 22 of 22: size budgets for core, render, pdf and root entries |
| Security review                          | Pass                              | `docs/validation/phase-2-security-review.md`                                  |
| Documentation                            | Pass                              | `docs/reference/{render,pdf,server}.md`, ADR 0018 and 0019                    |
| Completion report                        | Pass                              | `docs/roadmap/phase-2-report.md`                                              |

## Text layer investigation

Measured on the right-to-left statement printed by the pinned Chromium (Playwright 1.65.1) with embedded Noto Naskh Arabic:

| Variant         | Structure tree | Language | Arabic text extraction                                                                |
| --------------- | -------------- | -------- | ------------------------------------------------------------------------------------- |
| Default         | none           | none     | Visual order, presentation forms, NUL characters for glyphs without a Unicode mapping |
| `tagged: true`  | present        | present  | Identical to default                                                                  |
| `outline: true` | none           | none     | Identical to default (no headings in the document)                                    |
| Both            | present        | present  | Identical to default                                                                  |

Findings: tagging adds a structure tree and a document language (about 25 percent more bytes) which helps assistive technology navigation but does not repair the extracted text; Chromium does not write an `/ActualText` entry for shaped runs; the NUL characters come from contextual glyph forms that have no code point mapping in the font subset. Latin and numeric tokens inside Arabic text extract intact. A guard test fails if a future Chromium starts round-tripping Arabic or Urdu, so the documentation is updated when that happens.

Decision: the service produces tagged PDFs by default (ADR 0019). Copy, search and screen-reader reading order of Arabic and Urdu text in the PDF remain degraded. Mitigations for hosts that need them: deliver the HTML or the source data alongside the PDF; post-process the PDF with a tool that writes `/ActualText` from the RDT (not in scope for this package). This limitation is not claimed as solved.

## Performance (macOS x64, Node 24, Chromium 1.65.1, bundled Noto fonts)

| Case                                                 | Result                                                                                                               |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `render()` to HTML only, invoice with embedded fonts | 6.3 ms (mostly base64 of the font data)                                                                              |
| Invoice, one worker                                  | 177 ms per job                                                                                                       |
| Invoice, two workers                                 | 119 ms per job                                                                                                       |
| Invoice, four workers                                | 129 ms per job (no further gain on this laptop; throughput is bound by CPU cores, so tune `concurrency` to the host) |
| 500 row report, 16 pages, 553 KB                     | 494 ms per job                                                                                                       |
| 5,000 row report, 152 pages, 5.6 MB                  | 3.98 s                                                                                                               |

Browser launch happens once; recycling after 200 jobs is invisible to callers. Results are in `validation/artifacts/benchmarks/phase2-pdf-service.json`.

## Size budgets

Minified and gzip, browser bundle with tree shaking: core 107,049 and 34,728 bytes of 122,880 and 40,960; render 34,211 and 13,061 of 40,960 and 16,384; pdf 5,343 and 2,434 of 8,192 and 4,096; root entry 140,141 and 46,810 of 163,840 and 53,248.

## Notes

- Declarations for `docstudio/server` use structural types so consumers need no Node type packages; the node bundle check treats `playwright` as external.
- The service option `features.tagged` can turn tagging off.

## CI

Linux CI run 46063831385 on `phase/2-renderer-pdf` (commit `18ca3d3`): all jobs succeeded.
