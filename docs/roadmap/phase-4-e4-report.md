# Phase 4, E4 report: text, conditions and styles

Branch `phase/4-data-and-tables`. References: ADR 0025.

## Result

| Criterion                                                                             | Result | Evidence                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A text node mixes literals and expressions and round trips to the exact template JSON | Pass   | `content.browser.test.ts`: add text, add binding, edit a binding with the path picker, move and remove segments; the stored `content` equals the expected JSON array                                                 |
| `when` and `styleWhen` edits are undoable commands                                    | Pass   | Add and remove condition undo back to the original document; rule add, edit, property add and remove, rule removal and a full undo restore the original document                                                     |
| Only whitelisted style properties are offered                                         | Pass   | The property list of a rule equals the schema style properties minus those already set; the schema, not free text, defines them; an invalid value (`url(...)`) is refused and the template is unchanged              |
| Hidden-by-condition nodes are shown as such without being deleted                     | Pass   | A node whose condition is false is marked `hidden by condition` in the layer tree, renders no element in the frame, keeps its `when` in the template, and appears in the frame again when the condition becomes true |
| Missing and wrong-type bindings preview as the active policy shows them               | Pass   | A binding to a missing key previews `-` under `placeholder` and an empty text under `blank`, with the binding state `missing`                                                                                        |
| Typing in a literal segment coalesces into one undo step                              | Pass   | Typing into a segment changes it and one undo restores the original document                                                                                                                                         |
| List operations are pure                                                              | Pass   | `list-edit.test.ts`: insert, remove, replace, move and style property operations never mutate their input                                                                                                            |

## Defect found and fixed

A browser test that typed quickly into a segment failed about one run in four. The cause was not the editor: the whole designer was unmounting. The canvas measured the frame document while the frame was reloading, when the document has no root element, and `measureDocument` threw inside a React effect. With no error boundary React removed the whole tree, which dropped focus and the remaining keystrokes. `measureDocument` and the frame load handler now tolerate a missing root element (`scrollSize`), with unit tests for both cases, and a browser test types rapidly and asserts that the designer stays mounted with no page error. The test file passed five consecutive runs afterwards.

## Notes

- Conditional style rules write `{ when, style }` entries and remove the `styleWhen` property when the last rule is removed.
- The performance tests are allowed two retries because timing assertions are sensitive to CPU contention when many Chromium instances run in parallel; a genuine regression still fails three times in a row.
