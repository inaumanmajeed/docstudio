# Zoom, Fit width and Fit page

Zoom changes how large the page appears. It never changes the document.

## Zoom levels

The zoom list offers 25%, 50%, 75%, 100%, 125%, 150%, 200%, 300% and 400%. 100% means actual size: one millimetre is about 3.78 screen pixels. After Fit or wheel zoom the list shows the exact value, for example 83%. The zoom-in and zoom-out buttons step through the list. The accepted range is 10% to 400%.

## Fit width and Fit page

| Button    | Result                                                                  |
| --------- | ----------------------------------------------------------------------- |
| Fit width | The page width fills the workspace. A tall page then scrolls vertically |
| Fit page  | The whole page, width and height, is visible. Nothing scrolls           |

The fit calculation uses the real usable space: the workspace after the rulers, the scrollbar gutter, the workspace padding and the page shadow. It is recalculated when you press a fit button.

## Automatic fit when a document opens

A host can ask the designer to open fitted (the example host opens fitted to the page). The rules are:

- The fit never zooms above 100%.
- The fit repeats when the window is resized, a panel is opened, closed or resized, or the page size changes.
- As soon as you choose a zoom yourself, with the list, the buttons or the wheel, the automatic fit stops. It resumes when you press Fit width or Fit page.

Without this option the designer opens at 100%.

## Wheel and trackpad zoom

Hold Ctrl or Cmd and scroll to zoom. The point under the pointer stays under the pointer. A trackpad pinch works the same way, because browsers report it as a Ctrl wheel gesture. The gesture is handled by the editor, so it zooms the document and not the browser page.

## Zoom and precision

Coordinates, snapping and the rulers are all in document millimetres, so they stay correct at every zoom. The snapping distance is 6 screen pixels: at 400% that is a smaller distance in millimetres than at 25%. See [Smart guides and snapping](article:ui-guides).

## Limits

Zoom is not saved with the template. The fit mode is not saved either.
