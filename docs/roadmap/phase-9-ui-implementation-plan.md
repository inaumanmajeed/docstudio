# Phase 9: UI implementation plan (proposal, not started)

**Fifth revision (2026-12-11): the owner's final decisions on signature representation, page-number restart scope and PDF metadata are incorporated into phase 7's dependency table below.** Zero owner decisions remain outstanding; see `docs/roadmap/docstudio-capability-expansion-roadmap.md` section 4's decision register for the full accounting.

**Status: FINALIZED AND LOCKED AS THE AUTHORITATIVE DELIVERY SEQUENCE, fourth revision, decisions incorporated in the fifth.** Locking means this plan is the approved implementation baseline; it does not mean implementation has started. `docs/roadmap/docstudio-capability-expansion-roadmap.md` is the authoritative engine capability scope; this document is the authoritative delivery sequence for the UI that depends on it. Neither document contradicts the other as of this revision.

**Corrected sequencing rule (replacing an overly broad statement in the third revision that said the capability roadmap's engine stages "run in parallel with phases 1 to 14 below, not before them," without distinguishing which parts of which phase that applied to):** most of this plan's UI work is independent of the capability roadmap's engine stages and may proceed on no schedule but its own (classifications A and B; restyling or exposing a capability the engine already supports, verified in `docs/roadmap/docstudio-capability-expansion-roadmap.md`). Where a specific sub-item within a phase below depends on a capability the engine does not yet verifiably have (classifications C, D or E), that sub-item is named explicitly within its phase, together with its exact engine milestone and that milestone's own test gate, and that sub-item's implementation does not begin until its named engine milestone has passed its own tests. The governing rule, applied per sub-item, not per phase: **engine capability change, then engine tests proving it, then verified output, then designer UI, then end-to-end UI/output tests.** Phase 7 below is the phase with the most such sub-items and makes every one of them explicit in a dependency table, rather than describing the whole phase as blocked or the whole phase as independent.

Phases 3, 7, 11, 12 and 13 below were updated in this revision after the owner resolved the Template Library ownership, Document Preview distinction, version-history and mobile-editing decisions, and after this revision's direct re-verification found three further corrections (image corner radius, barcode symbology, and the PDF-outline mechanism all already exist in some verified form); see each phase for the resolution. No implementation step below has been started. Sequencing follows real dependencies found in the repository (ADR 0005/0021/0022/0023, the shared editor shell found in `docs/design/stitch-project-inventory.md` section 6, and `docs/design/stitch-screen-implementation-map.md`), not an arbitrary list order. No time estimates are given; there is no evidence in the repository to support one.

Every phase below must keep `pnpm run verify` green (policy, licenses, format, lint, typecheck, test, build, package check, audit) and must not touch `src/core`, `src/render`, `src/pdf` or `src/server`, per the Phase 9 freeze.

## 1. Design-system foundations

Files likely affected: `src/designer/designer-css.ts`, `src/designer/inspector-css.ts`, `src/designer/ui/icons.tsx`, `src/designer/ui/primitives.tsx`, a new `src/designer/ui/Badge.tsx` (or equivalent), `scripts/size-budget.json`.

Stitch references: `docs/design/docstudio-5.4-design-system.md` (all sections).

Dependencies: none; this is the base every other phase restyles against.

Engine APIs: none.

Decisions this phase must close first: how Inter/JetBrains Mono are loaded (self-hosted `.woff2` bundled in the package vs. a host-supplied font, given the designer's existing network/security posture and the `designerEntry` size budget of 405300 bytes minified / 127400 bytes gzip); every `material-symbols-outlined` glyph name found across all 20 areas converted to an inline SVG path in `ui/icons.tsx`'s `PATHS` table, per ADR 0023's "no icon font" rule (no font-loading shortcut is acceptable here).

Acceptance criteria: the CSS token block in `designer-css.ts` carries the verified color/spacing/radius/motion values from the design system doc; every glyph name enumerated in the per-screen fork findings has a corresponding inline SVG; `pnpm run build`'s size check still passes or the budget is deliberately raised with a recorded reason (as Phase 7 already did once, commit `632f8aa`).

Tests: visual/unit tests for the new `Badge` primitive; a policy test (or manual check) confirming no `@font-face` or `<link>` to an external font host was introduced.

Risks: font bundling blowing the size budget; under-building the icon set and discovering missing glyphs mid-phase 3 or 5.

## 2. Application shell restructuring

Files likely affected: `src/designer/Designer.tsx`, `src/designer/panel-layout.ts`, `src/designer/Splitter.tsx`, `tests/designer/panels.browser.test.ts`, `tests/designer/responsive.browser.test.ts`.

Stitch references: 02 Document Designer (desktop shell only; mobile shell is phase 13).

Dependencies: phase 1 (tokens/primitives).

Engine APIs: none; this is a pure layout change around the existing `Editor`.

Acceptance criteria: the shell renders as floating panel islands (toolbar islands, left/right floating panels, bottom command pill) per the design system's layout shape; `Designer.test.tsx` and `tests/designer/panels.browser.test.ts` still pass; `DesignerProps` is unchanged (no breaking change to the public API).

Tests: extend `panels.browser.test.ts` for the new shell geometry; keep `panel-layout.test.ts` passing or update it deliberately if the floating-panel sizing model changes the pure functions, with a reviewed reason.

Risks: the floating-panel model and the sandboxed-canvas-iframe model (ADR 0021) interacting badly at small viewports before phase 13's mobile shell exists; mitigate by keeping the existing `NARROW_QUERY` behavior as a fallback until phase 13 lands.

## 3. Main navigation and template library (resolved: host-owned, decision B)

Files likely affected inside `docstudio/designer`: none. This phase is now a documentation deliverable, not a UI build.

Stitch references: 01 Template Library (host-owned, not built here), 03 Component Library (catalog view, built here).

Dependencies: phase 1, phase 2.

Engine APIs: `validateTemplate`/`compile`, for the host's own per-card status badges.

Resolved: Template Library is host-owned. The smallest backward-compatible contract requires no new prop: `Designer`'s `defaultTemplate` is already consumed once at initialization, so a host remounts `<Designer key={templateId} defaultTemplate={...} />` to switch documents, exactly as today. See `docs/roadmap/docstudio-capability-expansion-roadmap.md` section 7.

Acceptance criteria: the integration pattern above is documented in `docs/center/` in the same change, per `.claude/rules/docs-center.md`; no new prop is added to `DesignerProps`.

Tests: none needed inside this package for Template Library itself; the Component Library catalog view (screen 03, excluding the internal handoff inspector) keeps its restyle tests from phase 7.

Risks: none remaining now that ownership is resolved; the risk this phase previously carried (building a package-owned template browser the architecture did not intend) no longer applies.

## 4. Canvas and page navigation restyle

Files likely affected: `src/designer/Canvas.tsx`, `src/designer/Ruler.tsx`, `src/designer/viewport.ts`.

Stitch references: 02 Document Designer (canvas region).

Dependencies: phase 1, phase 2.

Engine APIs: `render` via `canvas-html.ts`, unchanged.

Acceptance criteria: `canvas-chrome.test.ts`, `geometry.test.ts`, `frame-math.test.ts`, `measure.test.ts` all still pass; the sandboxed-iframe-plus-overlay model (ADR 0021) is unchanged; zoom/fit controls restyled to the design system's toolbar-island look.

Tests: existing files above; no new behavior, so no new test files expected unless the design adds a control that does not exist today (confirm during implementation).

Risks: none beyond ordinary restyle risk; this is the lowest-risk visual phase because the underlying pipeline is untouched.

## 5. Layers panel restyle

Files likely affected: `src/designer/Layers.tsx`.

Stitch references: 02 Document Designer (Layers tab), 11/12's layer-row patterns (restyled correctly, not copied, see item 6 below).

Dependencies: phase 1, phase 2.

Engine APIs: none.

Acceptance criteria: `layers-field-list.test.ts` passes; visibility/lock affordances keep the design system's documented 60%-opacity-hidden and locked-icon states; every layer row carries proper `aria-selected`, correcting the gap found in Stitch screens 11/12 rather than reproducing it.

Tests: `layers-field-list.test.ts`; add an accessibility assertion if one does not already exist in `tests/designer/accessibility.browser.test.ts` for layer row selection state.

Risks: none significant.

## 6. Properties inspector restyle

Files likely affected: `src/designer/Inspector.tsx`, `InspectorControls.tsx`, `InspectorParts.tsx`, `MultiInspector.tsx`, `StyleProps.tsx`, `QuickStyle.tsx`, `FormatPanel.tsx`, `PathPicker.tsx`, `BindPopover.tsx`.

Stitch references: 02 Document Designer (inspector region), 04/05 (style/spacing/binding sub-tabs), 11/12 (the free-text-for-enum defect to correct, not copy).

Dependencies: phase 1, phase 2.

Engine APIs: `schema-fields.ts` (already wraps `docstudio/core` schema metadata).

Acceptance criteria: every enum-like property (direction, alignment, justification, border style, counter style, and so on) renders as a dropdown, never a free-text input, per this repository's own UI rule; `BindPopover`/`PathPicker` either absorb or are replaced by the design's prominent `input-field-icon` binding-key control, decided during implementation, not improvised.

Tests: confirm existing coverage before changing behavior; add new tests only for new controls.

Risks: the inspector is the single largest file (564 lines) with the widest field-type surface; underestimating the number of distinct field renderers needed is the main risk here.

## 7. Component insertion and the ten component editors

Files likely affected: `Toolbox.tsx` (expand into "Blocks"), `ContentEditors.tsx`, `TableDesigner.tsx`, `TableRows.tsx`, `TableSetup.tsx`, `FrameEditor.tsx`, plus new files for any node type confirmed to have no dedicated editor yet (repeater empty-state authoring, field-list reorder).

Stitch references: 03 to 15 (eleven screens, ten shared-shell editors plus the catalog).

Dependencies: phase 1, 2, 5, 6 (needs the restyled shell, layers and inspector already in place).

Engine APIs: see `docs/design/stitch-screen-implementation-map.md` rows 03 to 15 individually; notably `RepeaterNode.empty`, `FieldListNode`, table/grid flow types, `Border.radius`, `BarcodeNode.format`, all already in `src/core/template/types.ts`.

**This phase splits into independent and engine-dependent sub-items; the two do not share one acceptance gate.** Build one reusable `ComponentEditorShell` driven by a per-node-type schema table first (per the finding that screens 04 and 06 to 15 share one shell, rather than ten bespoke components); this shell itself is independent UI work.

**Independent sub-items (classification A/B, build and test as fully functional controls now, no engine wait):** text styling, table/row/cell editing, grid gap controls, repeater empty-state authoring, field-list reorder/pairs/fallback, container/layout enum dropdowns, image source/alt/fit/fit-mode, **image corner radius** (`style.border.radius`, corrected to already exist in this revision), **barcode symbology selection** (`BarcodeNode.format`, corrected to already exist in this revision), header/footer page placement, show-rule and odd/even visibility, page-number counter style, logo-via-icon-registry binding, **the Signature Blocks-panel entry** (a pre-styled `ImageNode`, owner decision recorded 2026-12-11, no engine work needed, see the capability roadmap's Stage 0 decision register item 2).

**Engine-dependent sub-items (classification C/D/E, per the explicit dependency table in `docs/roadmap/docstudio-capability-expansion-roadmap.md` section 6.2; each is implemented only after its own named engine milestone passes its own tests, never before, and never as a disabled placeholder presented as the finished feature):**

| Sub-item | Blocked on | May start now? |
|---|---|---|
| Image crop/position controls | Capability roadmap Stage 1/3 (new `ImageNode` fields, render/PDF test) | Engine work: yes. UI work: no, not until that engine work's test passes |
| QR error-correction level control | Capability roadmap Stage 1 (`QrNode.level`, small) | Engine work: yes. UI work: no, not until the field exists and its render test passes |
| QR/barcode color and logo-overlay controls | Capability roadmap Stage 1/3, including the hard scan-integrity test gate | Engine work: yes. UI work: no, not until the scan-integrity test passes |
| Page-number start-offset control | Capability roadmap Stage 1/3 (`startAt`, small) | Engine work: yes. UI work: no, not until the render test passes |
| Page-number restart control (section-level only, owner decision recorded 2026-12-11) | Capability roadmap Stage 1/3 (`SectionNode.restartPageNumber`, render) | Engine work: yes, may start now, the owner's scope decision is recorded. UI work: no, not until the render test passes |
| "Collapse at page top" control | Capability roadmap Stage 1 (a new layout-position-aware mechanism) | Engine work: yes, longest lead time in this phase. UI work: no |
| Data-driven conditional page break control | Capability roadmap Stage 1 (`break` folded into `Style`, default approach) | Engine work: yes. UI work: no |
| PDF outline exposure (if surfaced in this editor rather than Publish/Preview) | Capability roadmap Stage 1 (production wiring, can start now) and heading-emission default | Engine work: yes. UI work: no, not until the server-side outline test passes |

**Resolved and removed from this table (owner decisions recorded 2026-12-11, no longer engine-dependent):** the signature insertion control moved to the independent list above (reuses `ImageNode`, no engine work, see the capability roadmap's Stage 0 decision register item 2). PDF author/subject/keywords fields are an owner-approved exclusion (register item 5); no row, no phase, no future work, this is permanently out of scope, not merely deferred.

None of the engine-dependent sub-items above may be shipped as a visually-present-but-nonfunctional or permanently-disabled control. A disabled state is acceptable only while its named engine milestone is actively in progress, during this same phase's development window, never as this phase's final, merged state for an in-scope capability. If a capability's engine milestone has not landed when this phase is otherwise ready to ship, that specific control is held back from the shipped UI entirely (not shown disabled) until it lands, and the phase's remaining, independent controls ship without it.

Acceptance criteria: every independent sub-item above is a real, functional, tested control; every engine-dependent sub-item has either shipped as fully functional (its engine milestone having already passed) or is absent from the shipped UI, with no fake, decorative, or permanently-disabled stand-in.

Tests: `table-edit.test.ts`, `table-grid.test.ts`, `table-map.test.ts`, `list-edit.test.ts`, `frame-math.test.ts` must keep passing; new unit tests for the shared shell and any new per-node editor; golden render tests per `.claude/rules/testing.md` for any node type gaining a new authoring surface (repeater empty state, field-list reorder); each engine-dependent sub-item's own test, named in the table above, must exist and pass before that sub-item's UI control is implemented, not merely before it ships.

Risks: the largest phase by file count; treating it as ten independent builds instead of one parametrized shell would multiply the work and the restyle inconsistency risk. Odd/even header/footer rules are a real, already-supported UI gap, not an engine dependency; do not defer it waiting on anything in the table above. Conversely, do not implement any row in the table above as a working control before its named test passes, even under schedule pressure.

## 8. Data binding restyle

Files likely affected: `DataPanel.tsx`, `PathPicker.tsx`, `BindPopover.tsx`, `ExpressionEditor.tsx`.

Stitch references: 05 Data and Binding.

Dependencies: phase 1, 2, 6.

Engine APIs: `data-context.ts`, `expression-edit.ts`, `expression-preview.ts`, unchanged.

Acceptance criteria: `data-context.test.ts`, `expression-edit.test.ts` pass; the bound/unbound/missing three-state model is visually distinct per the design system's binding tokens.

Tests: existing files above.

Risks: low; this module already closely matches the design's intent per the fork findings.

## 9. Diagnostics restyle

Files likely affected: `Problems.tsx`, a new presentation-formatting helper for `Diagnostic` -> card copy.

Stitch references: 17 Diagnostics.

Dependencies: phase 1, 2.

Engine APIs: `Diagnostic`, `compile` (unchanged).

Acceptance criteria: severity badges match the design system's `badge-diagnostic-*` convention exactly; the formatting helper is UI-only and introduces no new diagnostic fields on the engine side.

Tests: confirm existing `Problems.tsx` coverage before changing it; add tests for the new formatting helper.

Risks: low.

## 10. JSON configuration restyle and real validation wiring

Files likely affected: `JsonView.tsx`.

Stitch references: 18 JSON Configuration.

Dependencies: phase 1, 2.

Engine APIs: `compile`/`validateTemplate` replacing the mockup's plain `JSON.parse`.

Acceptance criteria: Apply JSON produces exactly one `Command`/`Patch` so it participates in the existing undo/redo stack, matching the design's own stated behavior; invalid JSON is caught by real schema/compile validation, not a syntax-only check.

Tests: confirm existing coverage; add a regression test for "apply invalid JSON is refused and the document is unchanged."

Risks: low; mostly wiring existing `compile` output into an existing panel.

## 11. Preview and printing restyle

Files likely affected: `PreviewDialog.tsx`.

Stitch references: 16 Document Preview.

Dependencies: phase 1, 2.

Engine APIs: `render`/`renderDocument` for both targets, `printHtml` (`docstudio/pdf`) per ADR 0043.

Resolved: the preview surface is two distinct, separately labeled states, a screen preview (`target: 'screen'`, the editor's own preview) and a print/PDF preview (`target: 'print'|'pdf'`, going through the real print/PDF pipeline for a true proof). Neither state may claim the other guarantees identical output.

Acceptance criteria: the browser/server boundary stays enforced: no import of `docstudio/server` or Playwright anywhere in `src/designer`; the two preview states are visibly distinguished in the UI, not merged into one view.

Tests: confirm existing coverage; `pnpm run policy`'s boundary check must stay green unchanged.

Risks: low, contingent on closing the target-mapping decision first.

## 12. Publish workflow and version history restyle

Files likely affected: `LibraryPanel.tsx`, possibly `library.ts` if the free-text changelog field (row 19b in the mapping) is confirmed to be new state rather than existing.

Stitch references: 19 Publish and Version History.

Dependencies: phase 1, 2, 7 (components must be publishable before their publish flow is restyled).

Engine APIs: `planPublish`, `executePublish`, `library.ts`'s `ComponentLibrary` port, `repin`/`repinAll`, `bumpVersion`.

Resolved: `VersionInfo`, `PublishRequest` and `PublishedComponent` already carry a free-text `notes: string` field (`MAX_NOTES = 1000`, confirmed by reading `src/designer/library.ts`); decision D is already fully satisfied, no engine change needed. Bump-type (`Bump`/`bumpVersion`) already exists; exposing a selector in the UI is a legitimate design choice for this phase to make, not a blocking decision.

Acceptance criteria: restore creates a new draft and never mutates history (ADR 0028/0030, already the existing behavior, must not regress); publish stays gated on zero diagnostic errors, with the UI linking directly to Diagnostics on a block, matching the design's own wiring; the version-history UI surfaces the existing `notes` field.

Tests: `library.test.ts` must keep passing; new UI-level publish-flow tests for the restyled surface.

Risks: none remaining from the version-notes question; the only remaining judgment call is whether to expose bump-type explicitly or infer it, which does not block starting this phase.

## 13. Mobile shell, drawers and bottom sheets

Files likely affected: new mobile-specific container components wrapping the existing panel content components (Layers, Inspector, DataPanel, Problems, JsonView); `panel-layout.ts` extended or superseded for phone viewports.

Stitch references: all 20 "*M" screens.

Dependencies: phases 1 through 12 (every panel this wraps must already be restyled and functioning at desktop size first).

Engine APIs: none beyond what desktop phases already use.

Resolved (decision A): mobile is a fully interactive editor using the same `Editor`/`Command`/document model as desktop, not a read-only preview. Stitch screen 20's "Responsive and Edge Cases" tab statement that mobile should show a "Best on desktop" banner is a documentation inconsistency in the source design, explicitly resolved in favor of the 20 interactive "*M" screens.

Acceptance criteria: every "*M" screen's structural findings in `docs/design/stitch-project-inventory.md` section 5 are honored: bottom nav replacing the left panel, one drawer/sheet open at a time with selection-preserving dismiss, zero hover-only controls, and tap-to-insert replacing drag-and-drop per screen 03M's explicit note.

Tests: new browser tests for phone-viewport interaction, none of which exist today (`tests/designer/responsive.browser.test.ts` currently covers only the narrow-desktop seam).

Risks: this remains the largest single UI phase by scope; it is sequenced after every panel it wraps already exists (phases 1 to 12), not because of any remaining policy ambiguity, which is now resolved, but because wrapping unfinished panels in a mobile shell would mean rebuilding the wrapper twice.

## 14. Accessibility and keyboard interactions

Files likely affected: cross-cutting; `tests/designer/accessibility.browser.test.ts`.

Stitch references: none directly; this phase corrects defects found in the mockups (missing `aria-selected` on layer rows in screens 11/12) rather than implementing a Stitch screen.

Dependencies: phases 2 through 13.

Engine APIs: none.

Acceptance criteria: every drag/drop interaction keeps its existing keyboard equivalent (ADR 0022: toolbox insert via Enter, move via Alt+arrow keys, polite live-region announcements); no new control introduced in phases 1 to 13 ships without a keyboard path.

Tests: `tests/designer/accessibility.browser.test.ts` extended per new control.

Risks: easy to under-invest in if treated as a final pass rather than a per-phase gate; recommend checking accessibility within each phase above, not only here.

## 15. Integration and regression testing

Files likely affected: none new; this is a verification pass.

Dependencies: all prior phases.

Acceptance criteria: the full existing `tests/designer/*.browser.test.ts` suite (34 files, covering accessibility, accordions, actions, authoring, canvas, components, content, data, drag-feedback, drag-release, expression, format, header-footer, inspector-performance, inspector, interaction, json-component, library-insert-target, library-region-render, lifecycle-quality, migration, multi-select, panels, performance, publish, quality, repeater, resize, responsive, rulers-guides, table-grid, table, tooltips, upgrade) passes unchanged in behavior (visual snapshot updates are expected and reviewed, behavioral regressions are not); `pnpm run verify` is green.

Tests: the existing suite itself is the deliverable here.

Risks: discovering a behavioral regression late because restyle work in phases 1 to 13 was not checked against this suite incrementally; recommend running the relevant subset after each phase above, not only at the end.

## 16. npm packaging and consumer verification

Files likely affected: `scripts/size-budget.json` (if genuinely needed, with a recorded reason, as Phase 7 already did once).

Dependencies: all prior phases.

Acceptance criteria: `pnpm run package:check` passes (pack, install into a clean project, resolve every subpath, type-check under NodeNext and Bundler resolution, inspect browser/Node bundles); no new published export was added (none is proposed by this plan); the `docstudio/designer` subpath still never pulls in Playwright or Node built-ins.

Tests: `pnpm run package:check` itself.

Risks: font/icon bundling from phase 1 is the most likely source of a budget or bundle-boundary failure discovered only here; this is why phase 1 explicitly calls out confirming the budget early rather than deferring that check to this phase.
