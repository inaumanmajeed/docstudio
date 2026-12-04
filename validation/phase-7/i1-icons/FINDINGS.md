# I1: inline SVG icons in the PDF

Verdict: PASS. Run: `cd validation && npx tsx phase-7/i1-icons/run.ts`. Real Chromium, three Lucide style icons (ISC) as inline SVG.

| Check                                                      | Result                                                    |
| ---------------------------------------------------------- | --------------------------------------------------------- |
| No raster image object in the PDF                          | PASS                                                      |
| Surrounding text extracted unchanged, page count unchanged | PASS                                                      |
| Each icon prints in its own colour                         | PASS                                                      |
| A thicker stroke prints more ink than a thinner one        | PASS                                                      |
| In RTL the arrowhead points left (`transform: scaleX(-1)`) | PASS (ink left of centre 756, right 365; LTR the reverse) |

Not covered here, belonging to the build: the registration validator rejecting hostile data (script, `href`, `style`, oversized path data), which has no code yet.
