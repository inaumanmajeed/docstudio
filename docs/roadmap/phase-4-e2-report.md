# Phase 4, E2 report: sample data and path picker

Branch `phase/4-data-and-tables`. References: ADR 0024, ADR 0026.

## Result

| Criterion                                                             | Result | Evidence                                                                                                                                                                                              |
| --------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sample data panel edits within the limits and refuses non-JSON        | Pass   | `data.browser.test.ts`: broken JSON and a 140 level nested value are refused with a message, the host callback is not called and the canvas keeps the current sample                                  |
| Path catalogue equals `listBindingPaths` at the scope                 | Pass   | `data-context.test.ts`: the current-scope choices at the top level and inside a repeater row equal `listBindingPaths` of the schema and of the items schema; root, parent and special paths are added |
| Unknown paths produce `UNKNOWN_BINDING` at the right node             | Pass   | Problems panel shows the code and pointer `/body/1/content/0`; the badge appears on the layer of that node only                                                                                       |
| A host schema never changes the compiled tree                         | Pass   | The `srcdoc` handed to the frame is byte identical with and without a supplied schema; the panel says which schema is in use                                                                          |
| Sample data changes re-render the canvas without remounting the frame | Pass   | The same `iframe` element shows the new data; `onSampleDataChange` receives the applied value                                                                                                         |
| Missing-data settings                                                 | Pass   | The Data panel shows the effective policy and what a missing key, a null, a wrong type and a present value display, computed by the core binder; `warn` shows `MISSING_DATA` and `WRONG_TYPE`         |
| Canvas row cap (ADR 0026)                                             | Pass   | 120 rows render as 50 on the canvas with a visible note `orders (50 of 120)`; the panel keeps the full sample; `previewRows` changes the cap; small samples show no note                              |

## Notes

- Sample data is state of the designer, initialised from the `sampleData` prop and synchronised when the prop changes; edits are reported through `onSampleDataChange` and never stored in the template.
- Loading from a file reads the file into the editor text; it is applied only with Apply, so the same validation applies. Files above 10 MB are refused.
- The inferred schema uses the default sampling of the first 1,000 items per array (ADR 0017).
