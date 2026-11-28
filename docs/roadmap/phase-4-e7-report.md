# Phase 4, E7 report: formatting

Branch `phase/4-data-and-tables`. References: ADR 0027.

## Result

| Criterion                                                                     | Result               | Evidence                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every built-in formatter is configurable and the expression passes validation | Pass                 | `format.browser.test.ts` wraps a binding in date, number, currency, percent and boolean through the format control and removes it again; `formatting.test.ts` evaluates a call for every descriptor with the real formatter registry                                              |
| The preview equals the formatter output for the active locale                 | Pass                 | A currency previews `$1,234.50` and, with a template locale of `de`, a number previews `1.234,50` and the same text appears in the rendered frame; the preview never uses the browser locale                                                                                      |
| Custom formatters                                                             | Pass with limitation | Host descriptors are accepted through the `formatterDescriptors` prop and listed in the control; a formatter without a descriptor stays editable as a raw `format` call with a note. The prop path is covered by `describeFormatter` and the raw call test, not by a browser test |
| Invalid options are refused with a message                                    | Pass                 | A currency code in lower case, a decimals value of 99 and a fractional decimals value are refused with a message naming the problem and the template is unchanged                                                                                                                 |
| Date options                                                                  | Pass                 | Style `long` previews `March 5, 2024` and a time zone is stored as the next positional option with the default style filled in                                                                                                                                                    |
| Right-to-left numerals                                                        | Pass with limitation | The preview element uses `dir="auto"` so Arabic digits and text display in their own direction; exact Arabic and Urdu strings depend on the runtime ICU data and are not asserted (docs/reference/registry.md)                                                                    |

## Notes

- Trailing options that are not given are omitted; a later option fills earlier ones with the descriptor defaults so the call stays positional.
- The control appears under every expression editor: text segments, table cells, footers and values.
