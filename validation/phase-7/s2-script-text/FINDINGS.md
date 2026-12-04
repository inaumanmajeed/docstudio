# S2 findings: Arabic and Urdu text layer, page number text, digits

Run: `cd validation && npx tsx phase-7/s2-script-text/run.ts`. Evidence: `result.json` (metrics and checks), `details.json` (per sample extraction, ToUnicode scan, digit tables), PDFs and rasters, all written to the artifacts directory `phase-7-s2` by the run. Runtime: Node 24.20.0, ICU 78.3, CLDR 48.0, Chromium from Playwright 1.65.1, text extracted with pdfjs 6.5 and PyMuPDF 1.28.

## Verdict: FAIL

The text layer cannot be fixed inside the package with CSS or PDF options. Two renderer defects and one schema gap are confirmed with measurements.

## 1. Text layer

Six samples (Arabic short, paragraph, mixed with a Latin name and digits; Urdu short, 5 sentence paragraph, mixed), each on its own page, rendered with 12 variants per font. Scores are means over the six samples.

| Font (baseline)    | pdfjs word recall | pdfjs U+0000 share | MuPDF word recall | MuPDF letter recall | Exact match |
| ------------------ | ----------------- | ------------------ | ----------------- | ------------------- | ----------- |
| Noto Naskh Arabic  | 0.27              | 34%                | 0.68              | 1.00                | 0 of 6      |
| Noto Nastaliq Urdu | 0.17              | 55%                | 0.68              | 1.00                | 0 of 6      |
| Noto Sans Arabic   | 0.27              | 35%                | 0.68              | 1.00                | 0 of 6      |
| Geeza Pro (system) | 0.91              | 0%                 | 0.91              | 1.00                | 2 of 6      |
| Arial (system)     | 0.64              | 0%                 | 0.96              | 1.00                | 0 to 2 of 6 |

- Cause: Skia writes a ToUnicode map only from the font cmap. Positional glyphs without a cmap entry get no mapping. The Naskh PDF has 95 mappings, 36 to presentation forms (U+FB50 to U+FEFF), 20 to base letters, none to multi code point sequences. Nastaliq has 197 mappings, none to presentation forms, and 55% of its glyphs extract as U+0000.
- What pdfjs returns for the first sample: `ﻢ U+0000 U+0000 ﺣ ﺮ ﻟ ا ...`, presentation forms in visual order with unmapped glyphs. MuPDF returns all letters (recall 1.00) but with the word order reversed and spaces inside words (`الرح يم نالرحم الله بسم`).
- Variants that change nothing at all (identical scores and 0.000 raster change): `font-variant-ligatures:none`, `text-rendering:geometricPrecision`, `text-rendering:optimizeSpeed`, `letter-spacing:0.001px`, `tagged:true`, `outline:true`, and combinations.
- Variants that improve extraction (Naskh pdfjs word recall 0.27 to 0.76, MuPDF 0.68 to 0.95): `font-feature-settings:"locl" 0,"ccmp" 0`. They also change the rendering: 1.2 to 1.7 times the baseline ink moved, letters detach and lines break differently (see `naskh-featuresLocalOff.pdf`). They work only by switching shaping off, so they are not a fix.
- Font choice is the lever. Fonts whose cmap carries presentation forms or ligature sequences (Geeza Pro has 4 multi code point ToUnicode entries) extract far better. The tested fonts are system fonts and are not redistributable. A redistributable font with full presentation form coverage was not tested because the spike may not install packages.
- Not tested: the Chrome PDF viewer (PDFium), which reorders right to left text differently from pdfjs and MuPDF.

## 2. Page number text on the print path

Template: footer `pageNumber` with the format `صفحة {n} من {total}`, target `print`.

- Confirmed: the generated rule is `@page{...@bottom-center{content:" " counter(page) "  " counter(pages)}}`. `marginContent` in `src/render/page.ts` removes every character outside `A-Za-z0-9 .,:()/-`, so the Arabic words are gone. The printed footer extracts as `3 1`.
- The Latin control (`Page {n} of {total}`) is correct on both targets: `Page 1 of 3`.
- A second defect on the `pdf` target: with registered fonts split by `unicodeRange`, the Arabic footer is not drawn at all (footer text on page 1 is empty). The preload element is `<span class="ds-c1">.</span>`, so only the Latin face is requested; the Arabic face loads lazily inside the footer document and the text stays invisible. Adding one Arabic character to that preload span makes the footer render (both Arabic formats pass).

## 3. Digits

- The runtime supports them: `ar-u-nu-arab` gives `١٬٢٣٤٬٥٦٧٫٨٩` and `ur-u-nu-arabext` gives `۱٬۲۳۴٬۵۶۷٫۸۹`.
- With the plain locales, Node gives Latin digits for `ar` and `ur`, but Arabic-Indic for `ar-EG` and `ar-SA`. DocStudio formatters follow the same runtime data: `ar` and `ur` print Latin digits (`1,234,567.89`), `ar-EG` and `ar-SA` print Arabic-Indic.
- DocStudio cannot select a numbering system: `config.locale` must match `^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$`, which rejects the one letter `u` extension, so `ar-u-nu-arab`, `ur-u-nu-arabext` and `ar-u-nu-latn` fail with `SCHEMA_VIOLATION`.
- Urdu currency prints `SAR 1,234.50` and the Urdu date uses Urdu month names with Latin digits.

## Consequences for the phase 7 plan

1. Workstream 4 must stop sanitizing page number formats in the print path (the characters can come through CSS `content` strings with proper escaping).
2. Workstream 2 must preload every unicode-range face used by header and footer templates, not only the Latin one.
3. Workstream 2 needs a numbering system option (a template setting or a relaxed locale pattern), with an ADR because it touches the schema.
4. The text layer needs a decision from the owner: accept it as documented, select fonts with presentation form coverage, or add a post process that writes ActualText. The last is a PDF library dependency and needs S1 to settle first.
