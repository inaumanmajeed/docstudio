# Phase 3, D8 report: JSON view and diagnostics

Branch `phase/3-designer`. References: `docs/reference/designer.md`.

## Result

| Criterion                                                    | Result | Evidence                                                                                                                                          |
| ------------------------------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Round trip of every reference document without change        | Pass   | `panels.browser.test.ts`: the JSON text parses to a value equal to the template file for the four documents and Apply is disabled while unchanged |
| Invalid JSON or an invalid template is never applied         | Pass   | Broken JSON shows "The JSON is not valid"; a template with an unknown node type shows "Change refused"; both leave the document byte-identical    |
| A valid JSON edit is one undoable patch                      | Pass   | An edit of a heading is applied through one `replaceDocument` command and one undo restores the original                                          |
| Diagnostics appear at the right node from their JSON Pointer | Pass   | A template with an invalid font size shows the pointer `/body/0/style/fontSize` in the problems panel and a badge on the layer of that node       |
| Large templates stay responsive within the D9 budget         | Pass   | See D9 and `docs/reference/designer.md`: 1,000 nodes and 10,000 nodes measured                                                                    |

## Defect found and fixed

The JSON view validated with default limits, so it could refuse a template the editor, configured with higher limits, accepts. It now validates with `editor.limits`.
