# Phase 5, F6 report: migrations UX

Branch `phase/5-components-and-lifecycle`. References: ADR 0031.

## Result

| Criterion                                                                                    | Result | Evidence                                                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An older template is migrated with the host registry and the steps and diagnostics are shown | Pass   | `migration.browser.test.ts`: a `0.8.0` template shows "Migrated from 0.8.0 to 1.0.0" with the two steps; `migration.test.ts` covers the chain, the original kept intact and a second run applying nothing |
| The template is read only until the author decides                                           | Pass   | While the migration is pending the toolbox and editing controls are disabled and the original document is unchanged; the canvas previews the migrated template                                            |
| Accepting replaces the document in one undoable step                                         | Pass   | Accept stores the migrated document as one `replaceDocument` step; undoing it restores the original exactly and brings the banner and read-only state back, because pending is derived from the document  |
| Keeping the original leaves it read only                                                     | Pass   | "Keep the original" leaves the document untouched and read only, says so, and cannot be pressed twice                                                                                                     |
| A gap, a newer major or a failed migration is reported without crashing                      | Pass   | `MIGRATION_GAP`, `UNSUPPORTED_VERSION` and `MIGRATION_FAILED` are shown, no accept button is offered, the designer stays mounted and a thrown message is not echoed                                       |
| A migration that produces an invalid template is refused                                     | Pass   | `prepareTemplate` validates the migrated result and reports failure with the validation errors (`migration.test.ts`)                                                                                      |
| A current template is unaffected                                                             | Pass   | No banner and the designer stays editable                                                                                                                                                                 |

## Notes

- Hosts that create their own editor call `prepareTemplate`, create the editor from `outcome.original` and pass `outcome` as the `migration` prop; the designer does the same itself when given `defaultTemplate` and `migrations`.
- The migrated document is never saved by the designer; the host decides when to store it.
- Banner and toolbar are wrapped in one top container so the grid layout of the editor is unchanged.
