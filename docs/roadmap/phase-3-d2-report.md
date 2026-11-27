# Phase 3, D2 report: commands and history

Branch `phase/3-designer`. References: ADR 0020.

## Result

| Criterion            | Result | Evidence                                                                                                                                                                                                                       |
| -------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Command coverage     | Pass   | `editor.test.ts`: insert, id generation, header creation, frame handling, move cycles, reorder, delete, duplicate, wrap, unwrap, set and prune, protected keys, replace, batch                                                 |
| Inverse round trip   | Pass   | Every reference document: edits then full undo equals the original, full redo equals the edited document                                                                                                                       |
| Property tests       | Pass   | `history.property.test.ts`: 60 seeded runs of up to 30 random commands on three reference documents; every state valid, refused commands leave state identical, forward patches replay to the final state, undo and redo exact |
| No mutation          | Pass   | Input template is unchanged after edits and undo                                                                                                                                                                               |
| Bounds               | Pass   | History depth 5 test, operation limit test                                                                                                                                                                                     |
| Coalescing and saved | Pass   | Window test, saved marker never merged into, dirty returns to clean on undo                                                                                                                                                    |
| Validity gate        | Pass   | A hostile style value is refused with diagnostics and state untouched                                                                                                                                                          |

## Notes

- Every successful command in the property tests passes `validateTemplate`; refusals come from the planner or the validity gate.
