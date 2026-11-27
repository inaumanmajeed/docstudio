# Phase 3 implementation plan: designer

Branch: `phase/3-designer`, advanced by fast-forward from the accepted `phase/2-renderer-pdf`. Scope: `src/designer` and its entry point `docstudio/designer`. Nothing from this phase goes to `main` (ADR 0007). Estimated 6 weeks for 2 to 3 engineers.

## Objective

A React visual editor that edits a template (schema v1) and shows exactly what the renderer produces. The canvas is custom and built on the shared renderer, so preview, print and PDF share one code path (ADR 0003, ADR 0018). Every edit is a command that yields a JSON patch pair, giving patch-based undo and redo. `@dnd-kit/core` handles insert and reorder drags; fixed-region move, resize and rotate use custom pointer handling (ADR 0005). No new template schema, no new layout engine, no second renderer.

## In scope

| Area                 | Deliverable                                                                                                                                                                                                                                                 |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Document model       | A framework-free editor core inside `designer`: immutable template state, selection, command set, patch recording, history stack. No React in this layer, so it is testable in plain Node                                                                   |
| Commands and patches | Insert, delete, duplicate, move, reorder, wrap and unwrap, set property, set style, set frame, edit page config and regions. Each command returns forward and inverse RFC 6902 patches; no command mutates its input                                        |
| Undo and redo        | Linear history over patches, coalescing of continuous edits (typing, drag, resize), bounded depth, a saved marker for dirty state, selection restored on undo and redo                                                                                      |
| Canvas               | Renders the template compiled with sample data through `render` into a sandboxed frame; overlay layer for selection, hover, drop indicators and handles, positioned from rendered element geometry through `data-ds-id`. Screen, print and PDF page views   |
| Drag and drop        | `@dnd-kit/core` for toolbox to canvas insert, canvas reorder and layer tree reorder; drop target resolution by container kind and slot rules; keyboard sensor and announcements                                                                             |
| Fixed regions        | Custom pointer handling for move, resize, rotate, snapping to edges, centres and other frames, guides, grid and nudge keys; frames in millimetres from the physical left and top (ADR 0004), z order controls                                               |
| Toolbox              | Built from the component registry metadata: built-in node types now, composite and custom definitions through registry extension. No domain knowledge                                                                                                       |
| Inspector            | Schema-driven property panels per node kind; style editor limited to the whitelisted style properties with validated values; tokens and named styles; page, region and section configuration; locked configuration shown read-only with the lock diagnostic |
| Layers               | Tree view of the template: select, rename, hide in the editor only, lock in the editor only, reorder by drag, expand and collapse, region grouping                                                                                                          |
| Page regions         | Header, footer and body editing contexts with their heights; page size, margins, orientation, direction and background                                                                                                                                      |
| JSON view            | Read and edit the template JSON with structural and semantic validation diagnostics mapped to JSON Pointers, apply as a single undoable patch, never applied while invalid                                                                                  |
| Diagnostics          | Live `validateTemplate` and compile diagnostics shown on nodes and in a problems panel, debounced off the main interaction path                                                                                                                             |
| Right to left        | Direction-aware designer chrome, logical layout of panels, RTL canvas pages, bidi-safe text editing, Arabic and Urdu sample documents in tests                                                                                                              |
| Accessibility        | Keyboard operation for every command, roles and labels, focus management, live announcements for drag and undo, visible focus, reduced motion                                                                                                               |
| Host contract        | `Designer` component and a headless `createEditor`; controlled and uncontrolled template, `onChange` with the patch, sample data, registry, formatters, locale, read-only mode. Persistence is the host's job                                               |
| Packaging            | `docstudio/designer` subpath with `react` and `react-dom` as optional peers, `@dnd-kit/core` as a peer or dependency as decided in ADR, a recorded size budget, browser-safe, root entry unchanged                                                          |
| Tests and docs       | Unit tests for commands and history, property tests for patch round trips, component tests, browser tests in pinned Chromium for drag, resize and canvas geometry, accessibility checks, reference docs, ADRs, milestone reports, completion report         |

## Out of scope

Binding and sample data editors, repeater and table designers, calculation and condition builders, formatting editors (Phase 4); component library UI, composite authoring, versioning, publish, rollback, dependents and migration UX (Phase 5); host integration examples, storage adapters, asset managers, deployment (Phase 6); collaborative editing, comments, rich text, charts, merged cells, nested tables, our own pagination or layout engine, any change to the template schema or the RDT contract without an ADR. In Phase 3 the table and repeater nodes can be selected, moved, deleted and have their basic properties edited, but their column, source and expression editors belong to Phase 4. Binding expressions are edited as JSON only.

## Public API (planned)

```
createEditor({ template, registry?, formatters?, sampleData?, limits? }) -> Editor
Editor: getState, subscribe, execute(command), undo, redo, canUndo, canRedo, select, markSaved
Designer (React): props template, defaultTemplate, onChange(template, patch), sampleData, registry, locale, direction, readOnly, target
applyPatch(template, patch) and invertPatch(patch, template) helpers
Command and Patch types
```

The headless editor is the contract tested most heavily; the React layer is a thin binding over it. React is imported only inside `src/designer` and only by the UI files. Entry point exports follow ADR 0002 with no additional entry points.

## Architecture decisions to record

| ADR  | Decision                                                                                                                                                                     |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0020 | Editor state and command model: immutable state, command objects, RFC 6902 patch pairs, coalescing rules, selection in history                                               |
| 0021 | Canvas strategy: render to a sandboxed frame from `render` output, overlay positioned by `data-ds-id` geometry, how edits re-render, how repeater and composite ids map back |
| 0022 | Drag and drop model: dnd-kit core usage, drop resolution rules, fixed-region pointer handling, snapping algorithm; outcome of the `@dnd-kit/react` reassessment              |
| 0023 | Designer dependencies and packaging: dnd-kit as peer or dependency, React peer range, size budget, styling approach for the editor chrome without a CSS framework            |

## Milestones

| #   | Milestone                                                                                                                                                                                                | Depends on |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| D1  | Foundations: dnd-kit reassessment and ADR, React and test tooling in the workspace, id mapping spike (RDT id to template node), editor state, selection, patch and command types, ADRs 0020 to 0023      | Phase 2    |
| D2  | Command set and history: all commands with patch pairs, undo and redo with coalescing, property tests for round trips, validation of every result through `validateTemplate`                             | D1         |
| D3  | Canvas: compile and render pipeline in a sandboxed frame, geometry measurement, selection and hover overlay, page views for the three targets, zoom, RTL pages                                           | D1, D2     |
| D4  | Shell, layers and toolbox: layout, resizable panels, layer tree with select and rename, toolbox from registry metadata, insert by click and keyboard                                                     | D2, D3     |
| D5  | Drag and drop: dnd-kit insert and reorder on canvas and layers, drop resolution and indicators, keyboard sensor, announcements                                                                           | D4         |
| D6  | Fixed regions: frame move, resize, rotate, snapping, guides, nudge keys, z order, millimetre fields, RTL handle behaviour                                                                                | D3, D5     |
| D7  | Inspector: schema-driven panels per node kind, style and token editing, page, region and section settings, lock display                                                                                  | D2, D4     |
| D8  | JSON view and diagnostics: edit and apply as one patch, pointer-mapped diagnostics, problems panel, node badges                                                                                          | D2, D7     |
| D9  | Quality: accessibility pass, RTL pass with Arabic and Urdu documents, performance on large templates, browser tests, packaging check and budget, documentation, security review notes, completion report | D3 to D8   |

Each milestone follows the Phase 2 process: acceptance criteria written into this plan first, implementation with tests, reference documentation and an ADR where a decision warrants one, a milestone report, `pnpm run verify`, commits in logical groups, a push, green Linux CI recorded in the report, then the next milestone.

## Milestone acceptance

Criteria are fixed here before implementation and may be tightened, never loosened, when a milestone starts.

| #   | Criteria                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | The `@dnd-kit/react` reassessment is recorded with a decision. React, React DOM and the component test environment are installed as pinned dev dependencies and run in `pnpm test`. A test proves every rendered `data-ds-id` maps to exactly one template node, or to a component instance for composite internals, including repeater suffixes; any gap is either closed in the designer or written up as a core change request for the user. State and command types exist. ADRs written |
| D2  | Every command is covered by unit tests; applying a command then its inverse returns a deep-equal template; applying forward patches from the initial state reproduces the final state; a random command sequence (seeded property test) keeps every intermediate template valid under `validateTemplate` or is rejected without changing state; inputs are never mutated; history depth and patch size are bounded; coalescing is tested                                                    |
| D3  | The canvas renders the Phase 1 reference documents identically to `render` output for the same target (byte comparison of the HTML handed to the frame). Selecting a node highlights its element; overlay rectangles match element geometry within one CSS pixel in Chromium. Edits re-render without remounting the frame. The frame is sandboxed with no script execution and a restrictive content security policy. RTL pages mirror correctly                                           |
| D4  | Layer tree reflects the template exactly and stays in sync through undo and redo. Toolbox lists every registered definition. Insert by click and by keyboard places a valid node at the selection. Panels resize with the keyboard. No domain terms appear in any label                                                                                                                                                                                                                     |
| D5  | Insert from the toolbox and reorder on canvas and layers work with pointer and keyboard. Invalid drops (frames outside fixed regions, slots in the wrong place, depth and node limits) are refused with an announcement and no state change. Every drop is one undoable step                                                                                                                                                                                                                |
| D6  | Move, resize and rotate produce frame values in millimetres to a documented precision; snapping and guides work within the documented tolerance; a whole drag is one undo step; nudge keys work; handles behave correctly on RTL pages; frames cannot leave the region by more than the documented overshoot rule                                                                                                                                                                           |
| D7  | Each built-in node kind has an inspector panel generated from the schema and registry; invalid values are refused with a message and never reach the template; only whitelisted style properties are offered; locked values are read-only and explain why; every edit is an undoable command; typing coalesces                                                                                                                                                                              |
| D8  | JSON view round trips every reference document without change; invalid JSON or an invalid template is never applied; diagnostics appear at the right node from their JSON Pointer; a valid JSON edit is one undoable patch; large templates stay responsive within the budget set in D9                                                                                                                                                                                                     |
| D9  | The phase acceptance criteria below all hold with evidence                                                                                                                                                                                                                                                                                                                                                                                                                                  |

## Phase acceptance criteria

1. **Edit fidelity.** Every edit produces a template that passes `validateTemplate`, or is refused with a diagnostic and no state change. No designer path can emit a template the renderer rejects structurally.
2. **Patch history.** Undo and redo are exact for every command, proven by round trip and seeded property tests; history is bounded; coalescing and the saved marker behave as documented.
3. **Shared renderer.** The canvas displays `render` output for the three targets with no second rendering path. A test fails if the designer imports anything that produces markup other than `render` for document content.
4. **Insert and reorder.** Toolbox insert and reorder on canvas and layers work by pointer and keyboard through `@dnd-kit/core`, with invalid drops refused and each drop one undo step.
5. **Fixed regions.** Move, resize, rotate, snap and guides work in millimetres with browser tests in pinned Chromium; frames stay inside fixed regions only.
6. **Inspector and layers.** Every built-in node kind and the page, region and section settings are editable through schema-driven panels; locked configuration is read-only; the layer tree matches the template through every edit.
7. **JSON view.** Round trip without loss for the reference documents; invalid input never applied; diagnostics mapped to nodes.
8. **Right to left.** The designer chrome, canvas and handles work in right-to-left with Arabic and Urdu reference documents; limits stated, not hidden.
9. **Accessibility.** Every command is reachable by keyboard; automated accessibility checks pass on the shell, inspector, layers and dialogs; drag and undo are announced.
10. **Safety.** The designer never evaluates template content, never writes markup from template values except through `render`, sandboxes the canvas frame, and refuses oversized input; each defence has a test.
11. **Performance.** A 1,000 node template stays interactive: documented budgets for command latency, re-render and selection, measured and recorded; a 10,000 node template degrades gracefully and does not freeze the page.
12. **Packaging.** `pnpm run package:check` passes; `docstudio/designer` is browser safe and has a recorded size budget; React stays an optional peer; the root entry and the core, render and pdf budgets are unchanged; no designer code reaches `server`.
13. **Governance.** `pnpm run verify` and Linux CI pass; no comments; no em dashes; ADRs 0020 to 0023; completion report with real evidence.

## Test strategy

Headless editor and commands in plain Node with seeded property tests. React components with a DOM test environment. Canvas geometry, drag, resize and snapping in pinned Chromium through Playwright, which the repository already runs on Linux CI. Accessibility checks with an open-licence rules engine as a dev dependency. Golden designer states for the four Phase 1 reference documents plus right-to-left variants. Tests never weaken to pass.

## Dependencies

Runtime: `react` and `react-dom` as optional peers (already declared), `@dnd-kit/core` 6.x (MIT). Dev only: React types, a DOM test environment, a component test helper and an accessibility rules engine, each pinned, license checked and approved before use. No styling framework, no component kit, no icon font. The published package keeps no runtime dependencies beyond the approved validator unless ADR 0023 records dnd-kit as one.

## Risks and decisions to confirm

- **Id mapping.** Compiled ids are the template id plus a repeater suffix, and composite internals are prefixed. Selecting and measuring on the canvas depends on mapping them back. Proposed: map in the designer with a deterministic rule and tests (D1). If that proves ambiguous, a small additive core change to carry origin pointers on RDT nodes would be requested through an ADR; I will not change core without your approval.
- **Canvas isolation.** Proposed: render into a sandboxed `iframe` with `srcdoc`, no scripts, with the overlay in the host document. The alternative of injecting markup into the host DOM is rejected because it needs raw HTML insertion. Cost: geometry is read across the frame boundary and fonts must load in the frame.
- **dnd-kit package.** Proposed: stay on `@dnd-kit/core` 6.3.1 as ADR 0005 says, and record the `@dnd-kit/react` reassessment in D1. Decision to confirm: dnd-kit as an optional peer (smaller package, host installs it) or a runtime dependency (simpler for hosts, breaks the no-runtime-dependency rule without an ADR). Proposed: optional peer alongside React.
- **Editing content with sample data.** Bound text shows sample values on the canvas, but Phase 4 owns the data editors. Proposed: the host supplies sample data, the canvas uses it, text content is edited in the inspector and JSON view, and inline on-canvas text editing is deferred to Phase 4 unless you want it earlier.
- **On-canvas text editing.** In-place editing with right-to-left and bound runs is the highest-risk interaction. Proposed: not in Phase 3; text is edited in the inspector.
- **Fixed-region estimate.** The largest piece (ADR 0005). Proposed: D6 gets two of the six weeks; if it overruns, rotate and guides move to a follow-up rather than weakening snapping or the undo guarantees.
- **Browser support.** Proposed: current evergreen Chromium, Firefox and Safari for the editor UI; automated browser tests run on Chromium only, the same limit as Phase 2.
- **Large templates.** Re-render on every edit may not scale. Proposed: debounce compile and render off the interaction path, render updates through the frame diff of the `srcdoc` only on commit, and set measured budgets in D9.
- **Locale of the designer UI.** Proposed: English labels with an injectable message catalogue; Arabic and Urdu UI strings are supplied by the host. Layout and direction support are in scope, translations are not.
- **Component test tooling.** Proposed dev dependencies: React 19 types, `jsdom` or `happy-dom`, Testing Library and `axe-core`, all MIT, each checked by `pnpm run licenses` before adoption.
