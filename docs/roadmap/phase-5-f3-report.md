# Phase 5, F3 report: authoring mode

Branch `phase/5-components-and-lifecycle`. References: ADR 0029.

## Result

| Criterion                                                                             | Result | Evidence                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The toolbox offers `slot` in component mode only                                      | Pass   | `authoring.browser.test.ts`: the tool list contains `slot` in component mode and not in template mode; `COMPONENT_NODE_FACTORIES` adds it and the default factories stay unchanged                                           |
| `$props` paths are suggested from the sample props and previewed                      | Pass   | The path picker offers `$props.title`; the preview shows the sample value; a misspelled `$props.titel` shows "Not in the data schema"; `data-context.test.ts` covers the scope, the catalogue and invalid sample props       |
| Validation allows props and slots in component mode and refuses them in template mode | Pass   | `editor.test.ts` and the browser test: the same document is valid with the `component` option and invalid without it; inserting a slot or setting a `$props` path in a template is refused and leaves the document unchanged |
| The component is previewed on its own                                                 | Pass   | The canvas wraps the component in a synthetic host instance and compiles it with the library as store; the frame shows the component with the sample props                                                                   |
| Canvas selection works through the wrapper                                            | Pass   | Elements of the component map back to template nodes (the preview instance prefix is stripped); the selection overlay matches the element within 1 px and clicking an element selects its node                               |
| Slot name is editable                                                                 | Pass   | The inspector offers the slot name for a slot node (it was hidden by the shared skip list); a rename is stored                                                                                                               |

## Notes

- Sample props are designer state like sample data and are never written to the template. The preview passes top level text, number, boolean and null values as the instance props; nested values are available to paths and previews through `$props` but not to the canvas wrapper.
- A gap found and fixed: the shared node field list skips `slot`, so a slot node had no editable name.
