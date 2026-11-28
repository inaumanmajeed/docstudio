# Phase 4, E3 report: expression editor and live preview

Branch `phase/4-data-and-tables`. References: ADR 0025.

## Result

| Criterion                                                                  | Result | Evidence                                                                                                                                                                                                                                 |
| -------------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every function can be created through the editor with valid arity          | Pass   | `expression.browser.test.ts`: all 35 functions of `EXPRESSION_FUNCTIONS` are chosen in the function control; after each the template value is a valid expression with that function and no alert is shown                                |
| An invalid structure cannot be committed and the message names the problem | Pass   | An unknown function typed in the JSON tab is refused with "Change refused" and the template keeps its value; the add and remove argument buttons are disabled at the arity limits                                                        |
| Preview equals the core evaluator for the same scope                       | Pass   | Eight expressions (path, arithmetic, condition, fallback, currency format, text join, aggregate with a per item part, count) show the value `evaluateExpression` gives; the preview uses the formatter registry the compiler would build |
| Typing in a fixed value coalesces into one undo step                       | Pass   | Typing "Hello world" changes the value and a single undo restores the original                                                                                                                                                           |
| Operable by keyboard alone                                                 | Pass   | The kind control is changed with the arrow key, a path is typed in the combobox and chosen with Enter, the suggestion list reports `aria-expanded`, and the preview shows the result                                                     |
| Calculation building                                                       | Pass   | A sum over `items` with the per item part `price` is built only through the controls and previews 15 as a number                                                                                                                         |
| Path warnings and fallbacks                                                | Pass   | A path missing from the schema shows "Not in the data schema"; a fallback can be added, edited and removed, and the preview shows the fallback                                                                                           |
| Wrap and unwrap                                                            | Pass   | Wrapping a path in an uppercase function previews `ADA`; removing the function restores the path                                                                                                                                         |

## Notes

- The editor appears wherever the schema declares an expression: QR and barcode values, repeater and table sources. Text content, conditions, columns and footers use it in E4 to E6.
- Suggestions inside a per item part use the item schema of the list being aggregated, so `price` is offered when summing `items`.
- The preview shows the value, its type, the binding state under the active missing-data policy and the diagnostic codes, and says "no rows in the sample data" when the scope has no row.
