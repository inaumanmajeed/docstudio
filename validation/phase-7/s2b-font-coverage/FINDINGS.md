# S2b: does the font decide the quality of the PDF text layer

Verdict: PASS. Run: `cd validation && npx tsx phase-7/s2b-font-coverage/run.ts`. Artifacts (PDFs and `rows.json`) are in `$DOCSTUDIO_ARTIFACTS_DIR/phase-7-s2b`.

## Question

S2 showed that Arabic and Urdu text in the PDF is lossy with Noto Naskh Arabic and that no CSS or PDF option helps. Is the font the lever, and can an open licensed font give a usable text layer?

## Method

The six S2 samples (Arabic and Urdu: short, paragraph or long, and mixed with a Latin name and digits) are printed through Chromium at 16 pt with each candidate font, extracted with pdfjs and PyMuPDF, and scored with the S2 code (word recall after normalization, share of unmapped `U+0000` characters). All candidates are OFL 1.1 fonts from the `@fontsource` packages, Arabic subset, regular weight.

## Results (word recall, pdfjs / PyMuPDF; unmapped share in pdfjs)

| Font                 | Arabic      | Urdu        | Unmapped Arabic / Urdu |
| -------------------- | ----------- | ----------- | ---------------------- |
| Noto Naskh Arabic    | 0.24 / 0.83 | 0.28 / 0.90 | 31% / 36%              |
| Amiri                | 0.96 / 0.96 | 0.94 / 0.97 | 0% / 0%                |
| Scheherazade New     | 0.84 / 0.94 | 0.89 / 0.97 | 3% / 2%                |
| Lateef               | 0.84 / 0.93 | 0.90 / 0.97 | 3% / 0%                |
| Cairo                | 0.88 / 0.90 | 0.96 / 0.94 | 0% / 0%                |
| IBM Plex Sans Arabic | 0.88 / 0.90 | 0.81 / 0.85 | 0% / 0%                |

## Findings

1. The font is the lever. A font whose glyphs each map to a Unicode or presentation form code point gives a usable text layer; Noto Naskh builds dotted letters from a dotless base glyph plus separate dot glyphs, which cannot be mapped back to one letter. Patching its character map cannot fix this, because the base glyph is shared by several letters.
2. Amiri is the best single choice for both Arabic and Urdu in Naskh style: no unmapped glyphs and word recall of 0.94 to 0.97 in both extractors. Cairo is the best sans style option.
3. The remaining loss against the source text is word order and spacing, which depends on how each viewer reads right to left runs, not on the font.
4. Nastaliq (Noto Nastaliq Urdu) stays poor (S2: 55 percent unmapped). The documentation should say that Nastaliq is chosen for appearance, and that Naskh fonts are the choice when copy, search and accessibility matter.

## Consequence for phase 7

The package fonts subpath (workstream 2) should ship Amiri as the default Arabic and Urdu Naskh face, and recommend it in the documentation. No PDF post processing is needed for the common case, which retires the text layer repair idea (S2b as first imagined). Open: Amiri adds about 128 KB per weight (Arabic and Latin subsets) to the package or becomes an optional peer `@fontsource/amiri`; the choice is an owner decision recorded in the plan.
