# Phase 4 implementation plan: data and tables

Branch: `phase/4-data-and-tables`, advanced by fast-forward from `phase/3-designer` (head `e0245eb`, Phase 3 implemented and verified, awaiting acceptance). Scope: `src/designer`, with no change to the template schema, the expression language or the renderer unless an ADR and your approval say so. Nothing from this phase goes to `main` (ADR 0007). Estimated 4 weeks for 2 to 3 engineers.

## Objective

Let authors bind documents to data without writing JSON: choose paths from the shape of the data, build calculations and conditions with a structural expression editor, design repeaters and tables, and format values, with a live preview of what each expression produces for the sample data. Every edit remains a Phase 3 command with patch history and the validity gate. The expression model stays the single declarative AST; there is still no textual language and no evaluation of JavaScript (ADR 0006).

## In scope

| Area                | Deliverable                                                                                                                                                                                                                                                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Data context        | A framework-free data context in `designer`: sample data, an optional data schema (host supplied or inferred with `inferDataSchema`), and `scopeAt(state, nodeId)` giving the data scope chain of a node (root, repeater item, table row, `$parent`, `$index`)                                                                    |
| Sample data panel   | View and edit sample data as JSON with limits and diagnostics, replace from a file or paste, show the inferred schema, choose between host schema and inferred schema; controlled and uncontrolled like the template                                                                                                              |
| Path picker         | Autocomplete of binding paths for the scope of the selected node from `listBindingPaths` and `resolveSchemaPath`, with type badges, `$root`, `$parent`, `$index`, `$count` and `$rows` where valid, and "unknown path" warnings from `checkBindings`                                                                              |
| Expression editor   | A structural editor for the expression AST: literal, path with fallback, function call with arguments and `of`; function picker grouped by purpose with arity checks from `EXPRESSION_FUNCTIONS`; drag-free, keyboard operable; JSON tab for the same value                                                                       |
| Live preview        | Evaluation of the expression against the sample data in the scope of the node, showing the value, its type, the binding state under the active missing-data policy, and diagnostics, using the core evaluator and binder only                                                                                                     |
| Text bindings       | Text `content` as an ordered list of literal and expression segments with add, remove, reorder and convert, shown as chips in the inspector                                                                                                                                                                                       |
| Conditions          | `when` editor on any node, `styleWhen` list editor (condition plus style) limited to whitelisted style properties, column `visible` editor; conditions are expressions built with the same editor                                                                                                                                 |
| Repeater designer   | Source path picker (collection binding), `as` alias, `empty` content region with its own layer and drop rules, scope-aware path picking inside the children, canvas preview showing the rendered rows                                                                                                                             |
| Table designer      | Columns: add, remove, duplicate, reorder, rename header, width mode and value, alignment, visibility condition, cell content (literal or expression with formatting); footer rows with spans, aggregates (`sum`, `avg`, `count`, `min`, `max`); `repeatHeader`, `zebra`, `emptyState`, `rowBreak`; column selection on the canvas |
| Formatting          | A format control for any binding: formatter name from the formatter registry, options (locale-aware preview, decimals, currency code, date style, time zone, boolean texts) described by designer-side descriptors, host descriptors for custom formatters                                                                        |
| Missing data        | Show the effective missing-data policy and placeholder, preview what a missing or wrong-type value shows on the canvas, and set `config.missingData`                                                                                                                                                                              |
| Packaging and tests | Same `docstudio/designer` entry, no new entry point, size budget revisited, unit tests for the pure layers, Chromium tests for interactions, accessibility and right-to-left cases, reference documentation, ADRs, milestone reports, completion report                                                                           |

## Out of scope

Reusable component library UI, composite authoring, versioning, publishing and migration UX (Phase 5); host integration examples, storage adapters, asset managers and deployment (Phase 6); a textual formula language, free-form scripting, new expression functions, new node types or schema changes (need an ADR); data source connectors and fetching data (the host provides data); merged cells, nested tables and pivoting; charts; on-canvas inline text editing (see decisions); collaborative editing.

## Public API (planned)

```
createDataContext({ sampleData, dataSchema?, limits? }) -> DataContext
DataContext: getSampleData, getSchema, scopeAt(state, nodeId), paths(scope), preview(expression, scope)
Designer props added: dataSchema, onSampleDataChange(data), formatterDescriptors, previewRows
Expression operations (pure): create, setFunction, setArg, addArg, removeArg, wrap, unwrap, toggleFallback
Commands added: addColumn, moveColumn, removeColumn, setCell, addFooterRow (each yields a patch pair)
```

The headless layers are the contract tested most heavily; React components bind them. React stays an optional peer; the designer still imports render only through its index and compiles only through core.

## Architecture decisions to record

| ADR  | Decision                                                                                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0024 | Data context and scopes: sample data and schema ownership, how `scopeAt` follows the evaluator scope model, inferred versus supplied schema, limits on sample data |
| 0025 | Expression editor model: immutable edit operations on the AST, function descriptors owned by the designer, preview by the core evaluator, no textual language      |
| 0026 | Table and repeater editing: column and footer commands, canvas column selection and rendered cell mapping, the preview row cap for large sources                   |
| 0027 | Formatting descriptors: designer-side descriptors for built-in formatters, host supplied descriptors for custom formatters, locale preview rules                   |

## Milestones

| #   | Milestone                                                                                                                                                                                              | Depends on |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| E1  | Foundations: data context and `scopeAt`, expression edit operations, function and formatter descriptors, column and cell mapping spike, ADRs 0024 to 0027                                              | Phase 3    |
| E2  | Sample data and path picker: sample data panel, schema inference and host schema, scope-aware path catalogue, unknown binding warnings in the problems panel, missing-data settings                    | E1         |
| E3  | Expression editor and live preview: structural editor, function picker, argument editing, fallbacks, JSON tab, preview with diagnostics and binding state                                              | E1, E2     |
| E4  | Text, conditions and styles: text segment editor, `when`, `styleWhen`, column `visible`, placeholder preview on the canvas                                                                             | E3         |
| E5  | Repeater designer: source, alias, empty region, scope-aware children, canvas preview rows, layers and drop rules                                                                                       | E2, E3     |
| E6  | Table designer: column and footer commands, cell editor, aggregates, table options, canvas column selection, undo and redo for every table edit                                                        | E3, E5     |
| E7  | Formatting: format control on bindings and cells, built-in and custom descriptors, locale preview, right-to-left numerals check                                                                        | E3         |
| E8  | Quality: accessibility pass, right-to-left pass with Arabic and Urdu data, performance (large sample data, large tables), browser tests, size budget, documentation, security notes, completion report | E2 to E7   |

Each milestone follows the Phase 3 process: acceptance criteria written here first, implementation with tests, reference documentation and an ADR where a decision warrants one, a milestone report, `pnpm run verify` on Linux, commits in logical groups, a push, green Linux CI recorded in the report, then the next milestone.

## Milestone acceptance

Criteria are fixed here before implementation and may be tightened, never loosened, when a milestone starts.

| #   | Criteria                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | `scopeAt` agrees with the core evaluator scope model for every node of the reference documents, including repeater items, table rows and `$parent` chains, proven by a test that compares it with the scopes `checkBindings` uses. Expression edit operations are pure, never mutate their input and always yield an expression that passes `parseExpression`, proven by seeded property tests. A spike shows how a rendered table cell or header maps to a column id, or writes up the core change request for you. ADRs written |
| E2  | The sample data panel edits data within the data limits and refuses non-JSON. The path catalogue for a node equals `listBindingPaths` of the schema at its scope. Unknown paths produce the `UNKNOWN_BINDING` warning at the right node. Choosing a host schema never changes the compiled tree or hashes. Sample data changes re-render the canvas without remounting the frame                                                                                                                                                  |
| E3  | Every function of `EXPRESSION_FUNCTIONS` can be created through the editor with valid arity; an invalid structure cannot be committed and the message names the problem; the preview equals `evaluateExpression` for the same scope for all reference expressions; typing in a literal coalesces into one undo step; the editor is operable by keyboard alone                                                                                                                                                                     |
| E4  | A text node can mix literals and expressions and round trips to the exact template JSON; `when` and `styleWhen` edits are undoable commands and only whitelisted style properties are offered; hidden-by-condition nodes are shown as such in the editor without being deleted; missing and wrong-type bindings preview as the active policy shows them                                                                                                                                                                           |
| E5  | A repeater can be created, bound, aliased and given an empty region; paths inside children resolve in the item scope; the canvas shows the rows of the sample data; invalid drops into the empty region are refused with an announcement; every edit is one undo step                                                                                                                                                                                                                                                             |
| E6  | Columns can be added, removed, duplicated and reordered; header, width, alignment, visibility, cell content and footer aggregates are editable; a column can be selected on the canvas and its overlay matches the rendered header cell within one CSS pixel; the resulting templates pass `validateTemplate`; every table edit is one undo step; a 5,000 row source does not freeze the page                                                                                                                                     |
| E7  | Every built-in formatter is configurable through the control and the resulting expression passes validation; the preview equals the formatter output for the active locale; custom formatters appear when descriptors are supplied and are usable as raw `format` calls when not; invalid options are refused with a message                                                                                                                                                                                                      |
| E8  | The phase acceptance criteria below all hold with evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

## Phase acceptance criteria

1. **No JSON required.** Every binding, condition, calculation, repeater and table feature of the Phase 1 reference documents can be authored through the UI; the JSON view remains available but is not needed.
2. **Edit fidelity.** Every edit yields a template that passes `validateTemplate` or is refused with a diagnostic and no state change; no UI path can produce an expression the evaluator rejects structurally.
3. **Preview truth.** The preview of an expression equals the core evaluator result for the same scope; the canvas shows the compiled and rendered result for the sample data through the shared renderer only.
4. **Scope correctness.** Path suggestions and warnings follow the evaluator scope model for root, repeater, table row, nested repeaters, `$parent`, `$index`, `$count` and `$rows`.
5. **History.** Every table, repeater, expression and format edit is a command with an exact inverse; typing and continuous edits coalesce; history stays bounded.
6. **Tables.** Column, cell, footer and option editing work by pointer and keyboard, with canvas column selection and browser tests in pinned Chromium.
7. **Formatting.** Built-in and host formatters are usable with locale-aware preview; output never depends on the browser locale unless the host asks.
8. **Missing data.** The configured policy and placeholder are visible in the preview, with wrong-type values flagged.
9. **Right to left.** Chrome, expression editor, table designer and previews work in right-to-left with Arabic and Urdu sample data; limits stated, not hidden.
10. **Accessibility.** Every new control is keyboard operable with names, roles and announcements; automated checks pass on the new panels.
11. **Safety.** The editors never evaluate template content as code, refuse prototype keys in paths, bound sample data and expression size, and never write markup except through the renderer; each defence has a test.
12. **Performance.** A 10,000 row sample data set and a 5,000 row table keep the designer interactive; budgets for preview latency, path catalogue and canvas re-render are measured and recorded.
13. **Packaging.** `pnpm run package:check` passes; `docstudio/designer` stays browser safe within a recorded, revisited size budget; no new entry point; core, render and pdf budgets unchanged.
14. **Governance.** `pnpm run verify` and Linux CI pass; no comments; no em dashes; ADRs 0024 to 0027; completion report with real evidence.

## Test strategy

Pure layers (data context, scopes, expression operations, column commands) in plain Node with seeded property tests, including a differential test of the preview against `evaluateExpression` and of `scopeAt` against the scope model of `checkBindings`. Components with the Phase 3 jsdom fixture where cheap, and in pinned Chromium through Playwright for interaction, geometry, keyboard, accessibility and right-to-left. Golden designer states for the four reference documents plus a data-heavy variant. Tests never weaken to pass.

## Dependencies

None new. React, React DOM and `@dnd-kit/core` as today; the evaluator, binder, schema helpers and formatters come from `docstudio/core`. Any dependency proposed later needs a license check and your approval; `axe-core` stays excluded (MPL-2.0).

## Risks and decisions to confirm

- **Table cell mapping.** The renderer gives the table an id but no ids to headers or cells. Proposed: map by position inside the designer (the n-th header cell and the n-th cell of a row belong to the n-th visible column, resolving `visible` with the core binder), proven in the E1 spike. If that proves ambiguous, a small additive renderer change (a `data-ds-col` attribute) would be requested through an ADR; I will not change the renderer without your approval.
- **On-canvas text editing.** Still the highest risk interaction. Proposed: not in Phase 4. Text is edited as segments in the inspector with the live preview; inline editing is deferred to a later phase unless you want it earlier.
- **Sample data ownership.** Proposed: sample data is not part of the template. The host supplies it and receives edits through `onSampleDataChange`, uncontrolled by default with a local copy, like the template. Decision to confirm.
- **Schema source.** Proposed: a host `dataSchema` wins; otherwise the schema is inferred from the sample data with the default sampling limit and shown as inferred. A schema never changes output (ADR 0017).
- **Function and formatter metadata.** `EXPRESSION_FUNCTIONS` holds arity only and formatters are bare functions. Proposed: the designer owns descriptors (group, label, help, argument roles, option specs) for the built-ins and accepts host descriptors for custom formatters, with no core change. Decision to confirm.
- **Large sources on the canvas.** Rendering 5,000 rows in the frame on every edit is not interactive. Proposed: the canvas compiles with a preview copy of the sample data in which each collection is capped at a configurable number of rows (default 50), clearly indicated in the UI, while the expression preview and warnings use the full data. Decision to confirm the default and the indicator.
- **No textual language.** The expression editor is structural only, as ADR 0006 settles. Typing a formula as text is not offered.
- **Phase 3 acceptance.** This plan assumes the Phase 3 report is accepted. Findings you raise on Phase 3 take priority over E1.
- **Estimate.** E6 (table designer with canvas selection) is the largest piece and gets one of the four weeks; if it overruns, footer aggregates move to a follow-up rather than weakening validation or the undo guarantees.
