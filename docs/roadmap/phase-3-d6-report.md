# Phase 3, D6 report: fixed regions

Branch `phase/3-designer`. References: ADR 0004, ADR 0022, `docs/reference/designer.md`.

## Result

| Criterion                                                      | Result | Evidence                                                                                                                                                                       |
| -------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Move, resize, rotate produce millimetre frames to one decimal  | Pass   | `interaction.browser.test.ts`: a 10 mm and 5 mm pointer move gives x plus 10 and y plus 5; a resize from the south east handle gives 40 by 35 mm; rotation is a multiple of 15 |
| Snapping and guides within the documented tolerance            | Pass   | A move to 9 mm snaps to the sibling edge at 8 mm and shows a guide; with Alt held a move of 10.4 mm does not snap (9.6 mm)                                                     |
| A whole drag is one undo step; nudge keys work                 | Pass   | Each gesture is undone with one undo and the document equals the original; five arrow key presses coalesce into one undo step                                                  |
| Handles behave correctly on right-to-left pages                | Pass   | The same tests run with right-to-left chrome and give the same physical values (ADR 0004)                                                                                      |
| Frames cannot leave the region by more than the overshoot rule | Pass   | A drag of 600 mm leaves the frame within the region plus 5 mm on both axes                                                                                                     |

## Notes

- The tests run on the certificate reference document with text and qr frames, with both chrome directions, 14 tests.
- Rotation and guides stay in scope; the contingency in the plan (moving them to a follow-up) was not needed.
- Frames use the physical left and top on every page direction, so the same pointer gesture gives the same values in right-to-left chrome; mirrored pages for flow content are covered in D3.
