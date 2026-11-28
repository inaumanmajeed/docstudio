# Phase 4 completion report: data and tables

Branch `phase/4-data-and-tables`, advanced from the accepted `phase/3-designer`. Scope: `src/designer` and the entry point `docstudio/designer`; no change to the schema, the expression language or the renderer. Plan: `phase-4-plan.md`. Milestone reports: `phase-4-e1-report.md` to `phase-4-e8-report.md`. Nothing was merged to `main` or published.

## Summary

Authors can bind documents to data without JSON: sample data and schema panels, scope aware path suggestions, a structural expression editor with a live preview that uses the core evaluator, text segments, conditions and conditional styles, repeaters with an empty state, a table designer with canvas column selection, and a format control. Every edit is a Phase 3 command with patch history and the validity gate, and the decisions confirmed in the plan were applied unchanged.

## Acceptance criteria

| #   | Criterion         | Result               | Evidence                                                                                                                                                                                                   |
| --- | ----------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | No JSON required  | Pass with limitation | Every binding, condition, calculation, repeater, table and format feature is available through controls. No test rebuilds a whole reference document through the UI; the features are covered individually |
| 2   | Edit fidelity     | Pass                 | Expression, list and table operations are validated (seeded property tests) and committed through the validity gate; refusals leave the template unchanged                                                 |
| 3   | Preview truth     | Pass                 | Preview equals `evaluateExpression` for the reference documents and a corpus; the canvas is the shared renderer only (`shared-renderer.test.ts`)                                                           |
| 4   | Scope correctness | Pass                 | `scopeFor` agrees with `checkBindings` for nested repeaters, `$root`, `$parent` chains, tables, the empty region and `$rows`                                                                               |
| 5   | History           | Pass                 | Table, repeater, expression, content and format edits are single undo steps; typing coalesces; removing a column and trimming the footer is one step                                                       |
| 6   | Tables            | Pass                 | 13 Chromium tests: columns, cells, footers, options, canvas column selection within 1 px, hidden column mapping                                                                                            |
| 7   | Formatting        | Pass with limitation | Built-in formatters with locale aware preview and validated options; custom descriptors are supported but not covered by a browser test                                                                    |
| 8   | Missing data      | Pass                 | The policy and placeholder results of a missing key, null, wrong type and present value are shown by the core binder                                                                                       |
| 9   | Right to left     | Pass with limitation | See the E8 report                                                                                                                                                                                          |
| 10  | Accessibility     | Pass with limitation | See the E8 report                                                                                                                                                                                          |
| 11  | Safety            | Pass                 | `docs/validation/phase-4-security-review.md`                                                                                                                                                               |
| 12  | Performance       | Pass                 | A 10,000 row sample and a 5,000 row table within asserted budgets                                                                                                                                          |
| 13  | Packaging         | Pass                 | `package:check` 23 of 23; designer entry 249,646 bytes against a raised 262,144 budget; no new entry point                                                                                                 |
| 14  | Governance        | Pass                 | policy, licenses, format, lint, typecheck, build and package check pass on Linux; no comments or em dashes; ADRs 0024 to 0027                                                                              |

## Defects found and fixed

1. Fast typing could unmount the whole designer when the canvas measured a reloading frame (Phase 3 code).
2. Dropping a toolbox item inside a container on the layer tree failed because `insert` refused the append index (Phase 3 code).
3. Selecting a repeater inserted a sibling instead of a child.
4. Footer rows wider than the table were possible through the first operations; the property test found it.

## Deviations and limits

- New commands for columns and footers were not added; edits use the existing `set` command (ADR 0026).
- The designer size budget was raised in this phase with the reasons recorded; headroom is about 5 percent.
- Browser tests run on Chromium only; timing tests may retry twice under CPU contention.
- Suggestions inside a per item part have no row preview; the `as` alias is stored but not used by the compiler.
- On-canvas text editing remains out of scope.

## Linux CI

| Commit    | Run         | Result  |
| --------- | ----------- | ------- |
| `701fdbc` | 46124713151 | success |

All six jobs (policy, lint, typecheck, build, test, security) passed on the last code and documentation commit, including the Chromium tests.

## Recommendation

Accept Phase 4 after review of the limits above; Phase 5 starts from this branch by fast-forward after acceptance.
