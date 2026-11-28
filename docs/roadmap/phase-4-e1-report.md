# Phase 4, E1 report: foundations

Branch `phase/4-data-and-tables`. References: ADR 0024 to 0027.

## Result

| Criterion                                                          | Result | Evidence                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scopeFor` agrees with the core evaluator scope model              | Pass   | `data-context.test.ts`: for nested repeaters, `$root`, two level `$parent` chains, an empty region and a table (cells, visibility, footer), the set of paths flagged unknown equals the `UNKNOWN_BINDING` warnings of `checkBindings` (more than 8 flagged paths out of more than 15 examined) |
| Expression operations are pure and always yield a valid expression | Pass   | `expression-edit.test.ts`: 80 seeded runs of 25 random operations; every accepted result passes `parseExpression`, every input is deep frozen and unchanged, more than 200 results accepted and more than 50 refused                                                                           |
| Every function can be created and is described                     | Pass   | `FUNCTION_DESCRIPTORS` is typed to require every name; a test compares its keys with `EXPRESSION_FUNCTIONS`, and `defaultCall` is valid for all 35 functions                                                                                                                                   |
| Preview equals the core evaluator                                  | Pass   | `data-context.test.ts`: every expression of the four reference documents gives the same value through `previewExpression` and `evaluateExpression`                                                                                                                                             |
| Table cell mapping spike                                           | Pass   | `table-map.test.ts`: for the tables of the flow report, invoice and right-to-left statement the number and text of rendered header cells equal the visible columns in order; a hidden column is dropped from both. No renderer change is needed                                                |
| ADRs written                                                       | Pass   | 0024 data context and scopes, 0025 expression editor model, 0026 table and repeater editing, 0027 formatting descriptors                                                                                                                                                                       |

## Decisions applied

All five proposals of the plan were confirmed: position-based column mapping with no renderer change, no on-canvas text editing, host-owned sample data, a preview row cap of 50, and designer-owned descriptors.

## Notes

- The plan listed new commands for columns and footers. They are implemented as pure operations applied through the existing `set` command (ADR 0026), which keeps the command set and its guarantees unchanged.
- Sample data that is not JSON or exceeds the limits is replaced by an empty object and reported, and the schema falls back to none.
