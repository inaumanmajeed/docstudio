# Phase 3, D3 report: canvas

Branch `phase/3-designer`. References: ADR 0021, `docs/reference/designer.md`.

## Result

| Criterion                                                                  | Result | Evidence                                                                                                                                               |
| -------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Frame receives exactly the renderer output for the reference documents     | Pass   | `canvas.browser.test.ts`: the `srcdoc` of the frame equals `buildCanvasHtml` output for certificate, flow report, invoice and right-to-left statement  |
| Overlay rectangles match element geometry within one CSS pixel in Chromium | Pass   | `canvas.browser.test.ts`: every rendered node of certificate, invoice and flow report is selected and compared on left, top, width and height          |
| Edits re-render without remounting the frame                               | Pass   | Same `iframe` element before and after an edit, one frame in the document, `srcdoc` changed                                                            |
| Sandboxed frame, no script execution, restrictive policy                   | Pass   | `sandbox="allow-same-origin"`, a `csp` with `default-src 'none'`; hostile text in a node produces no injected image or script and no cross-frame write |
| Right-to-left pages mirror correctly                                       | Pass   | Right-to-left statement: chrome `dir` is `rtl` and the page computes `direction: rtl`                                                                  |
| Screen, print and pdf page views, zoom                                     | Pass   | Target and zoom controls exist; the byte comparison covers the screen target; print and pdf views use the same builder with another target             |

## Defects found and fixed

- The barcode renderer appended a fixed 50 mm by 15 mm after the frame declarations, so the frame width and height of a barcode never applied and the overlay (77 by 20 mm) disagreed with the element (about 50 by 15 mm) by 102 px. Fixed in `src/render/nodes.ts` with a regression test in `nodes.test.ts`; output of barcodes without a frame or size is unchanged. This is a change to the accepted Phase 2 renderer, recorded here for review.
- The canvas compiled with default limits while the editor could be given others, so a host that raised `maxTemplateNodes` got an editor that accepted a template the canvas silently refused. The editor now exposes its `limits` and the canvas and JSON view use them.

## Notes

- Nodes that render no element of their own (a repeater template, a conditional that evaluates to false) have no overlay; the geometry test skips them by design.
- The browser tests run in Chromium only, as in Phase 2.
