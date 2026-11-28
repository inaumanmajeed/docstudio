# Phase 3 completion report: designer

Branch `phase/3-designer`. Scope: `src/designer` and the entry point `docstudio/designer`, plus two small fixes outside it that the browser tests required (listed under deviations). Plan: `phase-3-plan.md`. Milestone reports: `phase-3-d1-report.md` to `phase-3-d9-report.md`. Nothing was merged to `main`, nothing was published and no tags were created.

## Summary

The designer is a React editor over a framework-free editor core. Every edit is a command that produces forward and inverse JSON patches and is validated before it is committed. The canvas shows exactly what the renderer produces in a sandboxed frame, with an overlay positioned from the rendered geometry. Insert and reorder use `@dnd-kit/core`; fixed-region move, resize, rotate and snapping use custom pointer handling in millimetres. Layers, toolbox, a schema-generated inspector, a JSON view with pointer-mapped diagnostics, and keyboard-resizable panels complete the shell. The Phase 3 work was verified in real Chromium; doing so found and fixed five defects that the earlier jsdom tests could not show.

## Milestones

| Milestone | Delivered                                                             | Report                 |
| --------- | --------------------------------------------------------------------- | ---------------------- |
| D1        | Tooling, id mapping, state and command types, ADRs 0020 to 0023       | `phase-3-d1-report.md` |
| D2        | Command set, history, property tests                                  | `phase-3-d2-report.md` |
| D3        | Canvas, overlay, sandbox, right-to-left pages                         | `phase-3-d3-report.md` |
| D4        | Shell, layers, toolbox, resizable panels                              | `phase-3-d4-report.md` |
| D5        | Drag and drop                                                         | `phase-3-d5-report.md` |
| D6        | Fixed regions                                                         | `phase-3-d6-report.md` |
| D7        | Inspector                                                             | `phase-3-d7-report.md` |
| D8        | JSON view and diagnostics                                             | `phase-3-d8-report.md` |
| D9        | Accessibility, right to left, performance, packaging, security review | `phase-3-d9-report.md` |

## Acceptance criteria

| #   | Criterion            | Result               | Evidence                                                                                                                                                                                                               |
| --- | -------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Edit fidelity        | Pass                 | Every command is validated with `validateTemplate` or refused with no state change (`editor.test.ts`, 60 seeded property runs, JSON view and inspector refusal tests)                                                  |
| 2   | Patch history        | Pass                 | Inverse and replay round trips, property tests, bounded depth and operations, coalescing and saved marker (`editor.test.ts`, `history.property.test.ts`); typing and nudges coalesce in Chromium                       |
| 3   | Shared renderer      | Pass                 | The frame receives exactly the renderer output for four reference documents; `shared-renderer.test.ts` fails if the designer produces markup by another route                                                          |
| 4   | Insert and reorder   | Pass with limitation | Pointer insert, layer reorder and canvas reorder, each one undo step; keyboard insert and layer reorder. The dnd-kit keyboard sensor is not used and canvas reorder has no keyboard path other than the layer tree     |
| 5   | Fixed regions        | Pass                 | 14 Chromium tests in both directions: move, resize, rotate, snap, guides, nudge, overshoot; millimetres to 0.1                                                                                                         |
| 6   | Inspector and layers | Pass with limitation | Every toolbox type has a generated panel; page settings, header and footer heights, locked values and the layer tree are covered. The `slot` node has no panel because it exists only in component templates (Phase 5) |
| 7   | JSON view            | Pass                 | Round trip for four documents; invalid JSON and invalid templates never applied; one undoable patch; diagnostics mapped to nodes                                                                                       |
| 8   | Right to left        | Pass with limitation | Chrome, canvas page, panels and handles tested with right-to-left; limits listed in the D9 report (no on-canvas text editing, code fields stay left to right)                                                          |
| 9   | Accessibility        | Pass with limitation | Chromium accessibility tree and explicit checks, 14 tests; not a full WCAG audit because `axe-core` is MPL-2.0 and not permitted by the license policy                                                                 |
| 10  | Safety               | Pass                 | `docs/validation/phase-3-security-review.md`; each defence has a test                                                                                                                                                  |
| 11  | Performance          | Pass                 | 1,000 nodes: p95 command 36 ms, selection 220 ms; 10,000 nodes with a raised limit: p95 221 ms, selection 1.1 s, longest task 4.6 s; refused cleanly at the default limit; budgets asserted in tests                   |
| 12  | Packaging            | Pass                 | `package:check` 23 of 23 on Linux; designer entry 189,197 bytes minified against 215,040; React and dnd-kit stay optional peers; other budgets unchanged; no designer code reaches `server`                            |
| 13  | Governance           | Pass                 | policy, licenses, format, lint, typecheck, build, tests and package check pass on Linux; no comments; no em dashes; ADRs 0020 to 0023; Linux CI runs are listed below                                                  |

## Defects found by the browser tests

1. Dragging over the canvas froze the drag because the frame swallowed pointer events (fixed in `Canvas.tsx` and `Designer.tsx`).
2. The renderer ignored the frame size of barcodes (fixed in `src/render/nodes.ts`).
3. Inspector field ids collided, leaving inputs unnamed (fixed with `useId`).
4. The editor limits were not applied to the canvas or the JSON view (the editor now exposes `limits`).
5. The frame took keyboard focus with no visible indicator (removed from the tab order).

## Deviations

- `src/render/nodes.ts` was changed in an accepted phase to fix defect 2. Output for barcodes without a frame or explicit size is unchanged; a regression test was added.
- `axe-core` was not adopted (license). The plan named an open-licence rules engine; none of the permissive candidates was evaluated further.
- The dnd-kit keyboard sensor was not configured; keyboard operation uses explicit, announced commands.
- Requirement D4 for resizable panels was not met when D4 was first written; it was implemented and tested in this report's final pass.
- `tests/**/*.tsx` is now part of the TypeScript project.

## Risks and follow-ups

- Browser tests run on Chromium only. Firefox and Safari are supported by design but not tested.
- Performance figures come from one development machine and one CI run; the asserted budgets are about three times the measurements.
- A full accessibility audit with a screen reader and an approved rules engine is recommended before the first release (Phase 6).
- A 10,000 node layer tree renders 10,000 rows; it works within the budget but virtualisation would reduce the longest task.
- Slot editing and component authoring are Phase 5.

## Linux CI

| Commit    | Run         | Result  |
| --------- | ----------- | ------- |
| `1134d37` | 46113841774 | success |
| `781b0f3` | 46116105204 | success |
| `ec9948a` | 46117486779 | success |

`ec9948a` is the last code and test commit of the phase; all six jobs (policy, lint, typecheck, build, test, security) passed, including the 71 Chromium tests.

## Recommendation

Accept Phase 3 after reviewing the deviations above. Phase 4 starts from this branch by fast-forward and must not start before acceptance.
