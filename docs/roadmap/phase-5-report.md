# Phase 5 completion report: components and lifecycle

Branch `phase/5-components-and-lifecycle`, advanced from the accepted `phase/4-data-and-tables`. Scope: `src/designer` and the entry point `docstudio/designer`; no change to the schema, the expression language, the compiler or the renderer. Plan: `phase-5-plan.md`. Milestone reports: `phase-5-f1-report.md` to `phase-5-f7-report.md`. Nothing was merged to `main` or published.

## Summary

Authors can reuse and evolve documents safely. A component library (a host port with an immutable in-memory reference) can be browsed, searched and inserted as pinned instances with properties and slot regions; a template can be edited as a reusable component with slots and sample props and previewed on its own; components are published as immutable versions with notes and hashes after checks for validity, pins, cycles and unchanged content; pinned references show their status, impact previews compile the document before and after a change, and upgrade, rollback and upgrade all are single undoable steps; dependents (direct and transitive) are listed and shown before a major publish; and older templates are migrated visibly, read only until the author accepts or keeps the original.

## Milestones

| Milestone | Delivered                                                                                 | Report                 |
| --------- | ----------------------------------------------------------------------------------------- | ---------------------- |
| F1        | Library port, memory library, versions, publish planning, dependents, reference rewriting | `phase-5-f1-report.md` |
| F2        | Library panel, pinned instances, property editing, slot regions, canvas through the store | `phase-5-f2-report.md` |
| F3        | Authoring mode, slot node, sample props, standalone preview                               | `phase-5-f3-report.md` |
| F4        | Publish form, version list, read only version view                                        | `phase-5-f4-report.md` |
| F5        | Pin status, impact preview, upgrade and rollback, dependents                              | `phase-5-f5-report.md` |
| F6        | Migration banner, accept or keep original, read only pending state                        | `phase-5-f6-report.md` |
| F7        | Accessibility, right to left, performance, security review, documentation                 | `phase-5-f7-report.md` |

## Acceptance criteria

| #   | Criterion              | Result               | Evidence                                                                                                                                                                                        |
| --- | ---------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Reuse works end to end | Pass with limitation | Authoring, publishing, insertion with props and slots, preview, upgrade and rollback are each covered through the UI; no single test runs the whole path across two designers sharing a library |
| 2   | Immutability           | Pass                 | Frozen stored copies, refused republish and unchanged listings after every refusal (`library.test.ts`, `publish.browser.test.ts`)                                                               |
| 3   | Pinned references      | Pass                 | Every reference is exact; upgrade and rollback rewrite only the named reference, in one undo step, and the result validates (`upgrade.test.ts`, `upgrade.browser.test.ts`)                      |
| 4   | Impact visibility      | Pass                 | Dependents with transitive paths and the diagnostics before and after an upgrade are shown before anything changes; a major publish shows the dependents of the previous version                |
| 5   | Migrations             | Pass                 | Visible steps, read only until accepted, one undoable accept, reports for gaps, newer majors and thrown migrations without crashing (`migration.test.ts`, `migration.browser.test.ts`)          |
| 6   | Edit fidelity          | Pass                 | Component templates validate with props and slots and templates refuse them (`editor.test.ts`, `authoring.browser.test.ts`); all edits go through the validity gate                             |
| 7   | Shared renderer        | Pass                 | The canvas shows the compiled and rendered result, including expanded components, only through the shared pipeline; `shared-renderer.test.ts` covers the new files                              |
| 8   | Right to left and a11y | Pass with limitation | See the F7 report                                                                                                                                                                               |
| 9   | Safety                 | Pass                 | `docs/validation/phase-5-security-review.md`                                                                                                                                                    |
| 10  | Performance            | Pass                 | 200 components, 2,000 versions, 500 catalog templates and 100 instances within the recorded budgets                                                                                             |
| 11  | Packaging              | Pass                 | `package:check` passes; designer entry 277,995 bytes against a raised 307,200 budget; no new entry point                                                                                        |
| 12  | Governance             | Pass                 | policy, licenses, format, lint, typecheck, build and package check pass on Linux; no comments or em dashes; ADRs 0028 to 0031; Linux CI result below                                            |

## Defects found and fixed

1. A slot node had no editable name because the shared node field list hides `slot` (found by the authoring tests).
2. The panel showed the `sha256:` prefix as the short hash, hiding the informative part.

## Deviations and limits

- The library port is synchronous; hosts preload it. The memory library is a reference implementation and not a storage adapter (Phase 6).
- Rollback is a re-pin of references; there is no unpublish or delete of a version.
- Read only mode is a user interface state; hosts must enforce it on storage.
- The canvas preview of a component passes only top level text, number, boolean and null sample props to the preview instance.
- The designer size budget was raised in this phase with the reasons recorded.
- Browser tests run on Chromium only.

## Linux CI

| Commit    | Run         | Result  |
| --------- | ----------- | ------- |
| `856df76` | 46128649642 | success |

All six jobs (policy, lint, typecheck, build, test, security) passed on the last code and documentation commit, including the Chromium tests.

## Recommendation

Accept Phase 5 after review of the limits above; Phase 6 starts from this branch by fast-forward after acceptance.
