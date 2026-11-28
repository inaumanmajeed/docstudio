# Phase 3, D7 report: inspector

Branch `phase/3-designer`. References: `docs/reference/designer.md`.

## Result

| Criterion                                                          | Result | Evidence                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Panel per built-in node kind generated from schema and registry    | Pass   | `panels.browser.test.ts`: every toolbox type is inserted, selected and shows at least two fields; none is refused                                                                                                                                                                                            |
| Invalid values refused with a message and never reach the template | Pass   | A non-numeric size shows an alert and the document is byte-identical afterwards                                                                                                                                                                                                                              |
| Only whitelisted style properties offered                          | Pass   | Style fields are derived from the schema style definition; the test checks that `fontSize` is offered and that no css, url, expression or raw field exists                                                                                                                                                   |
| Page, region and section settings editable                         | Pass   | With nothing selected the inspector offers the page settings from the schema and the header and footer heights; `panels.browser.test.ts` edits a header height and the orientation, refuses a negative height and undoes both exactly. Section settings are the section node fields covered by the first row |
| Locked values read-only and explain why                            | Pass   | `Designer.test.tsx`: a locked page setting is disabled; locked fields carry the title "Locked by configuration"                                                                                                                                                                                              |
| Every edit is an undoable command; typing coalesces                | Pass   | Typing a name character by character changes the document and a single undo restores the original                                                                                                                                                                                                            |

## Gap found and closed

Header and footer heights (`page.header.height`, `page.footer.height`) had no inspector control although the plan lists page regions with their heights. They are now offered when the region exists.

## Defect found and fixed

Field ids were built from the property key and label only. The size section and the frame section both have `w` and `h`, so their ids collided and a label pointed at the wrong input, leaving the second input without an accessible name. Fields now use `useId`; the accessibility test found it and `Designer.test.tsx` was updated to find the control through its label.
