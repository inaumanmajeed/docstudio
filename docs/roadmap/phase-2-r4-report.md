# Phase 2, R4 report: page, targets and fonts

Branch `phase/2-renderer-pdf`. References: `docs/reference/render.md`, ADR 0003 and 0004.

## Result

| Criterion       | Result | Evidence                                                                                                                                                                                                        |
| --------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Screen target   | Pass   | `page.test.ts`: sheet size, padding from margins, header, body and footer order, literal page numbers, validated background                                                                                     |
| Print target    | Pass   | `@page` size and margins, in-flow header and footer repeat, backgrounds forced, margin box for page numbers, no wrapper without furniture, sanitized margin box text                                            |
| PDF target      | Pass   | Reserved margins (20 + 12 and 25 + 8), self-contained templates with `pageNumber` and `totalPages` spans, padding that places content in the margin, no furniture in the main document, escaping, RTL direction |
| Page validation | Pass   | Out-of-range and malformed size and margin values fall back; huge header heights clamp                                                                                                                          |
| Fonts           | Pass   | Seven rejected face cases, content signature checks, emission only for used families and only once, embedding in templates, preload in the main document                                                        |
| RTL and scripts | Pass   | Direction on document and templates, logical properties only, Nastaliq line height raised, Naskh and tall Nastaliq untouched                                                                                    |
| Determinism     | Pass   | 50 renders of every target identical                                                                                                                                                                            |

## Notes

- The in-flow wrapper table used by `print` for header and footer repeat is a Chromium-specific technique from Phase 0 (G3); real pagination behaviour of all three targets is verified in R7 with Chromium.
- Margin boxes carry only counters and sanitized text; header and footer content other than page numbers is repeated in flow.
- New diagnostic code `FONT_REJECTED`.
