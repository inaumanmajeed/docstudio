# Phase 3, D4 report: shell, layers and toolbox

Branch `phase/3-designer`. References: `docs/reference/designer.md`.

## Result

| Criterion                                                             | Result               | Evidence                                                                                                                                                                                                                  |
| --------------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Layer tree reflects the template and stays in sync through undo, redo | Pass                 | `panels.browser.test.ts`: layer ids equal the template node ids for the four reference documents, after an insert, after undo and after redo                                                                              |
| Toolbox lists every registered definition                             | Pass with limitation | The toolbox lists every registered type that can be inserted into a host template. `slot` is valid only in component templates (ADR 0015) and is excluded; the test states this rule. Component authoring is Phase 5      |
| Insert by click and by keyboard places a valid node at the selection  | Pass                 | `interaction.browser.test.ts`: Enter on a toolbox item inserts after the selected node and announces it; the inspector test inserts every toolbox type into the body and none is refused                                  |
| Panels resize with the keyboard                                       | Pass                 | Not present when D4 was first written; added in `Splitter.tsx`. `panels.browser.test.ts`: arrows, Shift arrows, Home and End within bounds on both side panels, in left-to-right and right-to-left, plus pointer dragging |
| No domain terms in any label                                          | Pass                 | `panels.browser.test.ts` scans toolbar, toolbox, tab, heading, field and button labels and `aria-label` values for domain terms                                                                                           |

## Notes

- The panel widths are state of the `Designer` component and are not persisted; persistence is the host's job.
- Hide and lock of layers are editor-only and are not written to the template.
