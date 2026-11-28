# Phase 5, F2 report: library panel and instances

Branch `phase/5-components-and-lifecycle`. References: ADR 0028, ADR 0029.

## Result

| Criterion                                                                     | Result | Evidence                                                                                                                                                                                         |
| ----------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The library lists every component with versions                               | Pass   | `components.browser.test.ts`: components are listed by name, versions newest first with the latest selected, and a search filters the list; an empty result says so                              |
| Inserting adds a valid pinned import and instance in one undo step            | Pass   | A pinned `card@1.1.0` import with a unique alias and the instance (props prefilled with the properties the component reads) are added by one batch command; one undo restores the exact document |
| Choosing an older version pins that version; repeated inserts keep one import | Pass   | `card@1.0.0` is pinned when selected; inserting twice gives two instances and a single import                                                                                                    |
| Props are edited with the expression editor                                   | Pass   | A text property changes the template and the canvas text; properties can be removed and offered again from the list of properties the component reads                                            |
| Property names are validated                                                  | Pass   | `__proto__`, `constructor`, names starting with a digit and names with spaces are refused with a message and the template is unchanged                                                           |
| Slots are their own layer regions that accept drops                           | Pass   | Each declared slot shows as "Slot: main" under the instance; a toolbox drop adds the node to `slots.main`, the canvas shows it and one undo restores the document                                |
| The canvas shows the expanded component                                       | Pass   | The library is the compile store, so the frame shows the component body (including a note that exists only in version 1.1.0) and updates with props                                              |

## Notes

- `component-info.test.ts` covers the props a component reads, the slots it declares and the instance plan (unique id, pinned import, valid result).
- The editor gained a `component` option and property (used by F3); the harness gained library, mode, sample props and migration inputs for later milestones.
- The vitest hook timeout and the layer tree equality test already account for region rows.
