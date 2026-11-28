# Phase 4, E5 report: repeater designer

Branch `phase/4-data-and-tables`. References: ADR 0024, ADR 0026.

## Result

| Criterion                                                           | Result | Evidence                                                                                                                                                                                                                    |
| ------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A repeater can be created, bound, aliased and given an empty region | Pass   | `repeater.browser.test.ts`: the toolbox creates it, the source is bound with the path picker (`orders`), the alias field stores `as`, and a button adds content to the empty state; the panel and the preview show "3 rows" |
| Paths inside children resolve in the item scope                     | Pass   | Inside the children the picker offers `name`, `$index` and `$root.customer.name`; a binding to `name` previews `A` (first row) and `$index` previews `0`                                                                    |
| The canvas shows the rows of the sample data                        | Pass   | Three rendered blocks for three rows, and `A,B,C` once the text is bound; with an empty sample the empty-state content renders and the row blocks disappear                                                                 |
| The empty region is its own layer with its own drop rules and scope | Pass   | The layer tree shows an "Empty state" row under the repeater that holds the empty content and accepts drops; paths inside it use the enclosing scope (`customer.name` offered, `name` and `$index` not)                     |
| Invalid drops are refused with an announcement                      | Pass   | Dropping a repeater onto its own empty state announces "Change refused" and leaves the document unchanged                                                                                                                   |
| Every edit is one undo step                                         | Pass   | A toolbox drop into the empty region undoes in one step to the exact previous document                                                                                                                                      |
| Collection preview                                                  | Pass   | A source expression previews the number of rows and the binding state under the active policy                                                                                                                               |

## Defects found and fixed

- Selecting a repeater and clicking a toolbox item inserted a sibling; a repeater is now an insert target for its children.
- Dropping a toolbox item onto the inside of any container row of the layer tree asked for the index `MAX_SAFE_INTEGER` and `insert` refused it as out of range, while `move` treated it as append. That drop never worked in Phase 3. `insert` now appends when the index is past the end and still refuses a negative index (`editor.test.ts`).
- The layer tree mixed the `empty` items with the children of a repeater with no way to tell them apart; they now sit under their own region row.

## Notes

- The `as` alias is stored but not used by the compiler, which uses positional scopes (`rdt-and-compile.md`); the panel does not offer alias based paths.
- Frame text waits in browser tests now use one helper that tolerates the moment the frame document has no body.
