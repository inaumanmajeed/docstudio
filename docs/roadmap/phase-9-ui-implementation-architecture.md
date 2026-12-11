# Phase 9: UI implementation architecture (proposal, not started)

Status: proposal only. No component has been created or modified. This document exists so that, after separate authorization, implementation can begin from an agreed structure instead of an improvised one.

**Status: accepted by the owner as the overall architecture (fourth revision), not reopened by this revision.** The owner's acceptance covers the module breakdown and responsibilities below; it does not by itself resolve the specific engine-dependency sequencing questions, which live in `docs/roadmap/docstudio-capability-expansion-roadmap.md` (the locked, authoritative engine capability scope) and `docs/roadmap/phase-9-ui-implementation-plan.md` (the locked, authoritative delivery sequence). This document covers the UI integration layer for capabilities the engine already supports (classifications A and B); where a section below depends on a capability the engine does not yet have (classification C, D or E), that is stated explicitly and the development plan and its dependency gate live in the capability roadmap and the implementation plan, not here.

**Second-revision note (preserved):** the owner resolved the open decisions from the first readiness report (mobile editing model, Template Library ownership, font loading, version history) and several open questions (Engineering Handoff Specification Inspector, Document Preview, spacer/page-break behavior). Sections 3, 5, 9, 10, 11 and 15 below were updated accordingly.

Scope: the Stitch project "DocStudio PDF Template Designer" (`projects/6653303160354984975`, design system "DocStudio 5.4, Minimal Creative Studio") is the visual target. It replaces the designer's current visual language. It does not replace or duplicate anything in `src/core`, `src/render`, `src/pdf` or `src/server`. The implementation lives entirely inside the existing `src/designer` folder, published through the existing `docstudio/designer` subpath. No new published entry point is proposed here; one would require a separate ADR per `.claude/rules/packaging.md`.

## 0. Constraints already settled (not reopened here)

- ADR 0005: the designer is built in-house on the shared renderer, with `@dnd-kit/core` for insert/reorder and custom pointer handling for fixed regions.
- ADR 0021: the canvas renders the shared renderer's HTML unchanged inside a sandboxed `iframe` (`srcdoc`, no `allow-scripts`); selection, hover, drop indicators and handles are an overlay in the host document positioned from `getBoundingClientRect` of elements carrying `data-ds-id`.
- ADR 0022: every drag/drop and every fixed-region move/resize/rotate is one command and one undo step; every drag interaction has a keyboard equivalent.
- ADR 0023: the designer chrome is styled by one CSS string with logical properties (no CSS framework, no component kit, **no icon font**).
- ADR 0028/0030: components are pinned `name@major.minor.patch`, published versions are immutable, rollback is a re-pin (never a deletion), upgrade/rollback are batch commands with an impact preview.
- ADR 0043: `designer` may import `pdf`'s `printHtml` only; it must never import `server` or Playwright.

Consequence for this phase: the Stitch screens are Tailwind-class HTML using Google's `material-symbols-outlined` icon font. Both choices conflict with ADR 0023 as literal implementation. The required translation (Tailwind utility intent to the existing `dsd-root` CSS-variable system, icon font glyphs to inline SVGs in `src/designer/ui/icons.tsx`) is visual-fidelity work, not an architecture change, and does not require reopening ADR 0023. This is called out explicitly so it is not rediscovered mid-implementation.

## 1. Application shell

Responsibility: top-level layout: toolbar region(s), left panel, canvas, right panel, bottom panel/tabs, and now (new) a studio-level navigation layer above the single-document editor, since Stitch screens 01 and 03 model whole-library browsing that the current shell does not have.

Related Stitch screens: 01 Template Library, 02 Document Designer (as the shell that hosts everything else).

Existing implementation: `src/designer/Designer.tsx` (847 lines) is the current shell: a CSS grid (`.dsd-root{display:grid;grid-template:auto minmax(0,1fr)/minmax(0,1fr)}`) with a fixed top toolbar (`ActionBar.tsx`), docked `Splitter.tsx`-resized side panels (`panel-layout.ts` governs widths and a `(max-width: 900px)` narrow query), and a bottom tab strip (`Tab = 'inspector' | 'data' | 'library' | 'json' | 'problems'`). `DesignerProps` already exposes `defaultTemplate`, `sampleData`, `dataSchema`, `registry`, `library`, `catalog`, `migrations`, `mode: 'template' | 'component'`, `direction`, `readOnly`, `target`, `themes`. This is the single entry point the new shell must keep working through (`docstudio/designer`'s `Designer` export), per the packaging rule that no new subpath is added.

Required UI work: restructure the shell from "docked panels around a fixed toolbar" to "floating panel islands over an open canvas" (per the design system's layout shape: `16px` outer padding, `16px` panel gaps, `44px` toolbar islands, `260px` left panel, `288px` right panel, `40px` bottom command pill). Add a studio-level view above the single-document editor for template/component browsing (see section 3), since today `Designer` only edits one in-memory template; there is no "library of templates" screen, only the component library port.

Engine APIs: none directly; this is a composition of existing panels.

State dependencies: existing `Editor`/`EditorState` (`createEditor`, `editor.ts`) stays the source of truth for the open document; the new studio/navigation layer needs its own, separate, host-supplied state (a list of templates to open), which does not exist today and is host-provided, not engine-provided (consistent with "host applications integrate through interfaces").

Tests: `Designer.test.tsx` already exists and must keep passing; shell restructuring needs new tests for the floating-panel layout at the breakpoints the design system and the existing `NARROW_QUERY` imply.

## 2. Main navigation

Responsibility: moving between the host's own template library UI and the document designer workspace that DocStudio provides.

Related Stitch screens: 01 Template Library, 02 Document Designer, 03 Component Library.

Resolved (decision B): Template Library is host-owned, not built inside `docstudio/designer`. "Main navigation" at the studio level (switching which template is open) is therefore host application chrome, not a DocStudio component. DocStudio's only involvement is being remounted by the host when the open document changes.

Engine APIs: none.

State dependencies: none inside `docstudio/designer`; the host owns its own navigation state.

Tests: none needed inside this package for this responsibility.

## 3. Template library (host-owned, decision B)

Responsibility: browse, search, create, rename, delete and open templates. This entire responsibility belongs to the host application, not to DocStudio.

Related Stitch screens: 01 Template Library, 01M (mobile).

Resolved contract (the smallest backward-compatible one, verified against the actual code): `Designer`'s `defaultTemplate` prop is consumed once, at initialization (`src/designer/Designer.tsx`: `prepareTemplate(props.defaultTemplate ?? EMPTY_TEMPLATE, ...)`, the standard React "uncontrolled, initial value" pattern). This means **no new prop and no API change are required.** A host builds its own Template Library UI, and when the user opens a different template, the host remounts `<Designer key={templateId} defaultTemplate={...} onChange={...} />`, the ordinary React idiom for swapping the document a component edits. This is documented, not implemented, by this phase; see `docs/roadmap/docstudio-capability-expansion-roadmap.md` section 7 for the full host/package responsibility split.

Existing implementation to reuse: `Designer`'s existing props, unchanged. `validateTemplate`/`compile` (`examples/studio-ui-adapter/src/documentEngine.ts`) for an optional per-template status badge in the host's own UI.

Required UI work inside `docstudio/designer`: none. The required work is a documentation deliverable: publishing the integration pattern above in `docs/center/` per `.claude/rules/docs-center.md`, so host integrators do not have to rediscover it.

Engine APIs: `validateTemplate`/`compile`, already existing, used by the host, not by a new package component.

State dependencies: host-owned; no new engine or designer state.

Tests: none needed inside this package; a host's own test suite would cover its Template Library.

## 4. Document designer workspace (canvas, page navigation, layers, inspector)

Responsibility: the core single-document editing surface: canvas, page navigation, the layer tree, and the properties inspector, as one coordinated workspace.

Related Stitch screens: 02 Document Designer, 02M.

### 4a. Canvas

Existing implementation: `src/designer/Canvas.tsx` (746 lines) plus `canvas-html.ts` (`buildCanvasHtml`), `canvas-chrome.test.ts`, `geometry.ts`/`geometry.test.ts`, `frame-math.ts`/`frame-math.test.ts`, `measure.ts`/`measure.test.ts`, `viewport.ts` (zoom, mm-to-px, fit). This already implements ADR 0021's sandboxed-iframe-plus-overlay model and ADR 0022's pointer-based fixed-region editing.

Required UI work: visual restyling of the chrome around the canvas (zoom controls, fit buttons, page indicator) to the new floating-toolbar-island look; the canvas rendering pipeline itself (iframe/srcdoc/overlay) is reused unchanged, since it is settled architecture and already produces exactly what `render` produces.

Engine APIs: `render` (via `docstudio/render`), already wired through `canvas-html.ts`; no new API needed.

Tests: `canvas-chrome.test.ts`, `geometry.test.ts`, `frame-math.test.ts`, `measure.test.ts` must keep passing; new tests only for new chrome.

### 4b. Page navigation

Existing implementation: page/region handling is part of the RDT and `render` (ADR 0003 pagination and page furniture; Phase 7's page regions work, ADR 0053). No dedicated "page navigator" component currently exists in `src/designer` as a separate file; check `Canvas.tsx` for inline page controls before assuming a new component is required.

Engine APIs: page count/structure comes from the rendered/compiled output, not a new API.

### 4c. Layers panel

Existing implementation: `src/designer/Layers.tsx` (400 lines), `layers-field-list.test.ts`. Already supports visibility/lock affordances (per the existing designer-css.ts `.dsd-root` rules referencing hidden/locked states), which match the design system's "Locked/Hidden Layers" state exactly (section 10 of the design system doc).

Required UI work: restyle only; the drag/reorder model (dnd-kit draggables, droppable rows, before/inside/after resolution per ADR 0022) is reused unchanged.

### 4d. Properties inspector

Existing implementation: `src/designer/Inspector.tsx` (564 lines), `InspectorControls.tsx`, `InspectorParts.tsx`, `MultiInspector.tsx`, `inspector-model.ts`, `inspector-css.ts`, `StyleProps.tsx`, `QuickStyle.tsx`, `FormatPanel.tsx`.

Required UI work: restyle to the `288px` floating right panel; the field-level logic (per-node-type property sets, multi-selection handling) is reused unchanged. The design system's `input-field-icon` convention (a dedicated binding-key input with a `link` glyph and binding-tinted styling) is new relative to today's inspector and should be checked against `PathPicker.tsx`/`BindPopover.tsx` to see whether it is a restyle or a new control.

Engine APIs: schema/field metadata from `docstudio/core` (`schema-fields.ts` already exists in `src/designer`, wrapping core schema information for the inspector).

Tests: `Inspector`-adjacent tests are implied by existing files but not enumerated here; confirm current coverage before changing behavior, only restyle without a corresponding behavior test gap.

## 5. Component library and component editors

Responsibility: browsing, inserting, and editing registered/reusable components (text, table, grid, repeater, field list, container/section, layout, image/media, header/footer, "document elements").

Related Stitch screens: 03 Component Library, 04 Text Editor, 06 Table Designer, 07 Table Editor, 08 Grid Editor, 09 Repeater Editor, 10 Field List Editor, 11 Container and Section Editor, 12 Layout Editor, 13 Image and Media Editor, 14 Header and Footer Editor, 15 Document Elements Editor (plus all 11 mobile counterparts).

Existing implementation: `src/designer/LibraryPanel.tsx` (334 lines, the published-component browser backed by `library.ts`/`publish-plan.ts`/`references.ts`/`upgrade.ts`), `ContentEditors.tsx`, `TableDesigner.tsx` (743 lines) with `TableRows.tsx`/`TableSetup.tsx`/`table-edit.ts`/`table-map.ts`/`table-grid.test.ts`/`table-map.test.ts`, `FrameEditor.tsx` (fixed-region frame editing), `FormatPanel.tsx`.

Required UI work: this is the largest single surface area in the Stitch file (11 of 20 product areas). Each named "editor" screen (04, 06 to 15) most likely maps to an existing contextual panel or dialog that already edits that node type's properties through the Inspector/ContentEditors/TableDesigner machinery, rather than eleven separate full-screen editors. Per `docs/design/stitch-screen-implementation-map.md` and `docs/roadmap/docstudio-capability-expansion-roadmap.md`, each sub-feature across these screens now has one of: (a) a restyle of an existing contextual panel, including several sub-features this document's earlier revision wrongly treated as missing and which direct code reading now confirms already exist (image corner radius via `Style.border.radius`, barcode symbology via `BarcodeNode.format`); (b) a new panel for a node type that already exists in the schema but has no dedicated editor UI yet; or (c) implementation that waits on a named engine milestone in the capability roadmap (image crop/position, signature, QR/barcode color and logo overlay, page-number restart), per the explicit per-capability dependency table in that document's section 6.2, never implemented as a working control before that milestone's own test passes.

Resolved (Engineering Handoff Specification Inspector, within screen 03): this content stays internal engineering documentation (preserved in `docs/design/stitch-screen-implementation-map.md` row 03b), not a consumer-facing designer screen or an implementation-plan milestone.

Engine APIs: `docstudio/core` schema and compile for validation of whatever is edited; no renderer or server APIs.

State dependencies: `Editor`/`commands.ts` (patch-based history, `json-patch.ts`); any new editor surface must emit the same `Command`/`Patch` shapes, never a parallel state model.

Tests: `table-edit.test.ts`, `table-grid.test.ts`, `table-map.test.ts`, `list-edit.test.ts`, `frame-math.test.ts` and siblings must keep passing; new node-type editors need new unit tests plus golden render tests per `.claude/rules/testing.md`.

## 6. Data binding

Responsibility: browsing the sample data/schema, choosing bind paths, building and previewing expressions.

Related Stitch screens: 05 Data and Binding, 05M.

Existing implementation: `src/designer/DataPanel.tsx` (174 lines), `PathPicker.tsx`, `BindPopover.tsx`, `ExpressionEditor.tsx`, `data-context.ts` (`createDataContext`, `pathChoices`, `scopeFor`, `capSample`), `expression-edit.ts` (full AST edit operations: `setPath`, `setFunction`, `addArg`, `removeArg`, `wrapInCall`, `unwrapCall`, `setFallback`, `setOf`), `expression-preview.ts` (`previewExpression`), `descriptors.ts` (`BUILTIN_FORMATTER_DESCRIPTORS`, `FUNCTION_DESCRIPTORS`).

Required UI work: restyle only, with one exception to verify: the design system's `input-field-icon` binding-key input (mono font, `link` glyph, violet binding tint) may be a new, more prominent control than today's `PathPicker`/`BindPopover` combination; confirm against the actual screen HTML before deciding whether this is a restyle or a new control.

Engine APIs: the expression AST evaluator in `docstudio/core`, already the single source of truth; the designer never evaluates a second expression language.

Tests: `data-context.test.ts`, `expression-edit.test.ts` must keep passing.

## 7. Diagnostics

Responsibility: surfacing compile/validation diagnostics (errors, warnings, info) with navigation to the offending node.

Related Stitch screens: 17 Diagnostics, 17M.

Existing implementation: `src/designer/Problems.tsx` (58 lines), reading `Diagnostic` (`code`, `message`, `path`, `severity`) from `docstudio/core`'s `compile`.

Required UI work: restyle to the design system's three-severity badge convention (`badge-diagnostic-error`/`warning`/`info`, matching `error-container`/`warning-container`/`secondary-container`). Confirm (during screen review) whether the Diagnostics screen implies any field beyond `code`/`message`/`path`/`severity`; if so, that is an engine dependency, not UI work, and must not be invented in the UI layer.

Engine APIs: `Diagnostic` type and `compile`'s diagnostics array, unchanged.

Tests: existing coverage of `compile` diagnostics in `src/core` tests; `Problems.tsx` itself has no dedicated test file found in this pass, check before assuming coverage.

## 8. JSON configuration

Responsibility: viewing/editing the raw template JSON.

Related Stitch screens: 18 JSON Configuration, 18M.

Existing implementation: `src/designer/JsonView.tsx` (108 lines).

Required UI work: restyle to the design system's `mono-md`/`mono-sm` JetBrains Mono tokens and panel chrome; functional behavior unchanged.

Tests: confirm existing coverage before changing behavior.

## 9. Preview and printing

Responsibility: previewing the compiled document (screen/print/pdf targets) and triggering a browser print.

Related Stitch screens: 16 Document Preview, 16M.

Existing implementation: `src/designer/PreviewDialog.tsx` (86 lines); printing goes through `docstudio/pdf`'s `printHtml` per ADR 0043, already demonstrated end to end in `examples/studio-ui-adapter/src/printing.ts` (`printRenderedDocument`, which rejects on unresolved diagnostics via `UnprintableDocumentError`).

Resolved: screen preview and print/PDF preview are two distinct, separately labeled UI states, not one view. Screen preview restyles `PreviewDialog.tsx` using `render(..., { target: 'screen' })`, the same pipeline the canvas already uses; it is the interactive editor's own preview experience and nothing more. Print/PDF preview is a separate action rendering with `target: 'print'|'pdf'` and, for a true proof, going through the actual PDF pipeline (`printHtml` in the browser, or a host's server-side `createPdfService` call, never imported into `src/designer`). The UI must not state or imply that the screen preview guarantees identical print/PDF output; see `docs/roadmap/docstudio-capability-expansion-roadmap.md` section 2.5 for the related, now-corrected finding that PDF title/language/tagged-accessibility output is already implemented, and the existing `tests/pdf/` suite for the fidelity checks that already exist between these two rendering paths.

Required UI work: restyle `PreviewDialog.tsx` into two labeled states as above.

Engine APIs: `renderDocument`/`render` for target-specific output, `printHtml` for the browser print path. Server-side PDF (`createPdfService`, Playwright) is a separate, host-owned capability per ADR 0043 and must never be imported into `src/designer`.

Tests: confirm existing coverage; the browser/server boundary itself is enforced by `pnpm run policy` (boundary rules), not by a UI test, and must stay enforced unchanged.

## 10. Publish workflow and version history

Responsibility: publishing a component to the library, viewing its version history, upgrading or rolling back dependents.

Related Stitch screens: 19 Publish and Version History, 19M.

Existing implementation: `publish-plan.ts` (`planPublish`, `executePublish`), `library.ts` (`ComponentLibrary`, `Bump`, `VersionInfo`, `bumpVersion`, `sortVersions`, `latestVersion`), `references.ts` (`findDependents`, `repin`, `repinAll`, `rewriteReferences`), `upgrade.ts` (`libraryEntries`, `pinStatuses`, `previewRepin`, `upgradeAllToLatest`), surfaced today through `LibraryPanel.tsx`.

Required UI work: restyle only. Resolved (decision D): `VersionInfo`, `PublishRequest` and `PublishedComponent` (`src/designer/library.ts`) already carry a free-text `notes: string` field (`MAX_NOTES = 1000`), confirmed by reading the file directly; this already is the free-text change-summary decision D asks for, no engine change needed. The Stitch screen's version-history affordances do not imply deletion or mutation of a published version, consistent with ADR 0028 (immutable versions) and ADR 0030 (rollback is a re-pin, never a removal); decision D explicitly keeps this unchanged.

Engine APIs: the `ComponentLibrary` port, unchanged; a host still backs `list`/`get`/`publish`.

Tests: `library.test.ts` exists at the module level; UI-level publish-flow tests need to be added for the new surface, not for new engine behavior.

## 11. Mobile navigation, drawers and bottom sheets

Responsibility: the entire designer experience at a phone viewport: bottom navigation, pages, layers, blocks, data, inspect, editing drawers, bottom sheets.

Related Stitch screens: all 20 "*M" mobile screen instances.

Existing implementation: `panel-layout.ts`'s `NARROW_QUERY = '(max-width: 900px)'` and `fitPanels`/`maxFor` already implement a "narrow desktop" responsive seam (panels shrink and can close), documented today in `docs/center/ui-architecture/ui-responsive.md`. This is not a phone-sized, bottom-nav, drawer-and-sheet experience; it is panel-width degradation on a still-desktop layout. The Stitch mobile screens are a materially different interaction model.

Resolved (decision A): mobile is a fully interactive editor, using the same `Editor`/`EditorState`/`Command`/`Patch` document model as desktop, not a read-only preview. Stitch screen 20's "Responsive and Edge Cases" tab states mobile should show a "Best on desktop" banner with preview-only access; this is treated as a documentation inconsistency in the source design, now explicitly resolved in favor of the 20 "*M" screens, which all show fully interactive editing. Navigation, panels, drawers and component insertion are adapted for touch (bottom nav replacing the left panel, one drawer/sheet open at a time, zero hover-only controls); tap-to-insert replaces drag-and-drop for component insertion, per screen 03M's explicit note, while every other interaction still produces the same one-command-one-undo-step result as its desktop equivalent (ADR 0022).

Required UI work: a distinct mobile shell (bottom tab bar replacing the side panels, drawers/sheets replacing docked panels), reusing the same underlying panel content components (Layers, Inspector, DataPanel, etc.) inside new mobile-specific containers, not a parallel implementation of their logic and not a second editor or a duplicated document model.

Engine APIs: none beyond what desktop already uses.

State dependencies: `EditorState` is shared; only the shell/container differs by viewport. A mobile-specific UI state (which drawer/sheet is open) is new, local UI state, not engine state.

Tests: browser tests for mobile interactions per `.claude/rules/testing.md` ("Designer: browser tests for interactions"), none of which exist yet for a phone viewport.

## 12. Shared design-system components

Responsibility: the primitives every panel is built from (buttons, badges, inputs, tabs, tables-as-chrome).

Related Stitch: the design system's five component families (badge, button, input-field, table, tabs), see `docs/design/docstudio-5.4-design-system.md` section 9.

Existing implementation: `src/designer/ui/primitives.tsx` (`IconButton`, segmented controls, etc.), `ui/Select.tsx`, `ui/icons.tsx` (inline SVG `PATHS` table), plus the CSS string in `designer-css.ts`/`inspector-css.ts`.

Required UI work: extend `primitives.tsx` with a `Badge` primitive (numeric/status/binding/diagnostic/dot variants) that does not exist today; extend `designer-css.ts`'s token block (`--b`, `--p`, etc.) with the design system's actual palette, spacing and radius values from `docs/design/docstudio-5.4-design-system.md`; extend `ui/icons.tsx`'s `PATHS` table with every `material-symbols-outlined` glyph name found during screen review, as inline SVG, per ADR 0023's "no icon font" rule.

Tests: new primitive components need unit tests consistent with existing `primitives`/`icons` usage patterns (no dedicated test file was found for `primitives.tsx`/`icons.tsx` in this pass; confirm before assuming coverage).

## 13. State management

No new state layer is proposed. `Editor`/`EditorState`/`Command`/`Patch` (`editor.ts`, `commands.ts`, `json-patch.ts`) remain the single source of truth for the open document, unchanged by this phase. The only genuinely new state is: (a) host-level template/component list browsing (template library, section 3), owned by the host per the "host applications integrate through interfaces" rule, and (b) local, ephemeral mobile shell UI state (open drawer/sheet, active bottom-nav tab), owned by the new mobile shell components, not by `Editor`.

## 14. Engine integration

No engine change is proposed or required by this document. The verified public surface this phase consumes is exactly: `compile` and `Diagnostic` (`docstudio/core`), `renderDocument`/`render` (`docstudio`/`docstudio/render`), `createIconRegistry` (`docstudio/render`, for document icons, unrelated to designer chrome icons), `printHtml` (`docstudio/pdf`), and the existing designer-internal modules listed in sections 1 to 12. `createPdfService`/`launchPlaywright` (`docstudio/server`) stay host-only and must never be imported into `src/designer`; this boundary is enforced today by `pnpm run policy` and stays enforced.

## 15. What this phase does not decide

**Fifth revision (2026-12-11): every item this section previously listed as open is now resolved.** Resolved by the owner across revisions 2 and 5: Template Library ownership (host-owned, section 3), the mobile editing model (fully interactive, section 11), font loading direction (bundled WOFF2 preferred, pending measurement, design system doc section 8/13), version history's free-text summary (already supported, section 10), the Engineering Handoff Specification Inspector's status (internal documentation, section 5), the screen-vs-print/PDF preview distinction (section 9), signature representation (reuse `ImageNode`, no dedicated node type), page-number restart scope (section-level only), and whether other PDF metadata fields are wanted (no, an explicit, recorded exclusion). Resolved by direct code and test inspection: `Style.border.radius` already covers corner radius; `BarcodeNode.format` already covers barcode symbology; the PDF outline mechanism is already proven and tested, narrowed to production wiring and a heading-emission default, neither needing an owner decision. The full decision register is `docs/roadmap/docstudio-capability-expansion-roadmap.md` section 4; zero owner decisions remain outstanding there.

What remains genuinely open is an implementation-time detail, not a scope decision: the exact mobile shell structure (one new top-level component vs. responsive variants of each existing panel). The policy (fully interactive) is resolved; the component structure is an implementation-time decision for Stage 7 of the capability roadmap / phase 13 of the implementation plan, to be made during that work, not before it.
