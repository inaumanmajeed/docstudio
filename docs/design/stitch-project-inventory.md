# Stitch project inventory: DocStudio PDF Template Designer

Source: Stitch project `projects/6653303160354984975`, retrieved via `mcp__stitch__get_project`, `mcp__stitch__list_screens`, `mcp__stitch__get_screen` and `mcp__stitch__download_file`.

## 1. Project metadata

| Field | Value |
|---|---|
| Title | DocStudio PDF Template Designer |
| Project id | `6653303160354984975` |
| Owner role | OWNER (current user) |
| Created | 2026-12-06 |
| Last updated | 2026-12-10 |
| Visibility | PUBLIC, sharing `ANYONE` / `COMMENTER` |
| Project type | DESIGN_V2 |
| Node count | 41 (1 design system instance, 40 screen instances: 20 desktop, 20 mobile) |

## 2. Design system

One design system node, `node_11101692046048889282` ("DocStudio - Design System"), retrieved in full. Documented separately in `docs/design/docstudio-5.4-design-system.md`; not repeated here.

## 3. Retrieval status

40/40 screen instances retrieved successfully across two retrieval passes (areas 01 to 10, then 11 to 20). Zero failures. Every screen's `screenshot` field was empty (`{}`); no raster screenshot exists for any of the 40 screens in Stitch. The downloaded HTML (`htmlCode`) is the only fidelity source for every screen; nothing was assumed from a title or thumbnail alone.

## 4. Screen inventory

| # | Area | Desktop screen id | Mobile screen id | Desktop retrieval | Mobile retrieval |
|---|---|---|---|---|---|
| 01 | Template Library | `node_17312016343268482055` | `node_15305399145143284678` | success | success |
| 02 | Document Designer | `node_12618499602354550828` | `node_8529294114543337835` | success | success |
| 03 | Component Library | `node_15295229357996044058` | `node_2873567391603730324` | success | success |
| 04 | Text Editor | `node_14092852452666600557` | `node_6308319002803221817` | success | success |
| 05 | Data and Binding | `node_12999804395076187052` | `node_11470167026267151957` | success | success |
| 06 | Table Designer | `node_9338500481832058634` | `node_14824514388566072098` | success | success |
| 07 | Table Editor | `node_15970173078128164036` | `node_1784713178260140654` | success | success |
| 08 | Grid Editor | `node_10158356112941712644` | `node_14014733721752855313` | success | success |
| 09 | Repeater Editor | `node_17181223591571453056` | `node_2826749898630483402` | success | success |
| 10 | Field List Editor | `node_12384907733097553138` | `node_3274161825356677720` | success | success |
| 11 | Container and Section Editor | `node_13660369287560190960` | `node_7279954668145408157` | success | success |
| 12 | Layout Editor | `node_14876921099754640911` | `node_5338407203448342534` | success | success |
| 13 | Image and Media Editor | `node_12608469850249062779` | `node_8326132372034260960` | success | success |
| 14 | Header and Footer Editor | `node_14628723753720306618` | `node_6317582067003614349` | success | success |
| 15 | Document Elements Editor | `node_5374171084662410438` | `node_2075652548997867288` | success | success |
| 16 | Document Preview | `node_3793566798338581728` | `node_12864980688282269163` | success | success |
| 17 | Diagnostics | `node_10583819483082072306` | `node_2972932393513516989` | success | success |
| 18 | JSON Configuration | `node_2710598023097377923` | `node_14362538754107157462` | success | success |
| 19 | Publish and Version History | `node_7134119397983718820` | `node_15596321262989674803` | success | success |
| 20 | Product States, Flows and Edge Cases | `node_9746077308115003254` | `node_15784139815683599999` | success | success |

## 5. Per-area summary

Full structural detail (regions, components, icon glyphs, states) lives in the fork retrieval transcripts this document was built from; only the implementation-relevant summary is kept here, per the instruction to avoid duplicating the whole project in Markdown.

**01 Template Library.** Desktop: toolbar with a live template-count badge and a Populated/Loading/Empty view-state switch; filter bar (search, status pills, page size); three explicit states (populated grid, skeleton loading, empty state); Create/Rename and Delete modals. Mobile: condensed header, horizontal filter pills, single-column cards, a "Needs review" card links straight to Diagnostics instead of "Open"; no modals shown on mobile.

**02 Document Designer.** The hub screen. Desktop: identity/action toolbar islands; a 5-tab left panel (Pages/Layers/Blocks/Assets/Data); a nested, up-to-4-level layer tree with hidden-layer support; center canvas with a floating contextual toolbar; a right contextual inspector that changes fields by node type; a bottom command pill that expands into a Diagnostics/JSON/Problems/Data drawer. Mobile: compact top bar, a floating contextual selection chip, a bottom-sheet inspector, and a bottom docked nav bar (Pages/Layers/Blocks/Data/Inspect) replacing the desktop's docked side panel, each destination other than Inspect opening as a full-screen drawer.

**03 Component Library.** Desktop: a 3-tab view (Catalog + Handoff Inspector, Component Reference Sheet, Drag and Drop/Insertion Specification). The catalog's "Engineering Handoff Specification Inspector" states each component's literal `engineType` alongside kind/parent/children/props/binding/resize/icon, Stitch's own bridge from design block to schema node type. Mobile: a component-count badge, category pills, a vertical card list with an "Edit Ref" link per card, and an explicit footer note that mobile insertion is tap-to-insert-after-selection, not drag-and-drop.

**04 Text Editor** (component reference 1 of 10, shared 10-tab switcher with 06 to 15). Six selectable text node variants (H1, Label, Badge, H2, Paragraph, Rich Text with a binding badge); inspector has Style/Spacing/Binding sub-tabs (content, font, size/weight, line-height/letter-spacing, bold/italic/underline, 4-way alignment, color+opacity; width/margin; one bound-path field). Mobile reduces the switcher to 5 editors and the inspector to Content and Font/Size-Weight only.

**05 Data and Binding.** Desktop: a status chip ("8 Bound, 1 Unbound, 1 Missing"); three columns (available data keys with per-key status badge; a selected-key panel with type/sample/target/expression and Apply/Unbind; a read-only syntax-colored sample JSON preview). Mobile: the three columns become a 3-segment tab switch. This screen's bound/unbound/missing model maps directly onto the existing binding and missing-data semantics.

**06 Table Designer.** An in-place commit/cancel flow (not a reference doc) for configuring a table or repeater-table already placed in the document: structure list with column widths, a live-styled preview table with click-to-select columns, and a column inspector (width, padding, alignment, borders/rules, row-repeater binding). Mobile: horizontally scrollable preview with an explicit swipe hint; the borders/rules control is absent on mobile, a real feature reduction.

**07 Table Editor** (component reference 2 of 10). The generic table/row/cell reference: nested layer tree with a distinct selected-cell treatment; contextual toolbar ("+ Row, + Col, Align Right, Bind"); inspector schema changes by node level (table: columns/widths/header/striping/source; row: height/background/keep-together; cell: binding expression with pipe/filter syntax, alignment, typography, padding, per-side borders). Mobile flattens the tree to a 3-chip switcher and isolates the cell inspector to Align and Format only.

**08 Grid Editor** (component reference 3 of 10). Three example grids (2, 3, 4 columns); inspector schema splits grid-container (column count, fr-based sizing, separate column/row gap, alignment, padding/margin, background/border) from grid-child (width/height, its own nested flow stack, padding, background/border). Mobile shows only the 3-column example and merges column/row gap into one field.

**09 Repeater Editor** (component reference 5 of 10). A populated repeater with a nested item-template child, shown beside a visually distinct empty-state repeater (dashed border, literal fallback copy rendered inline). Inspector schema differs for repeater (array binding, direction, item spacing, empty-state copy, padding/borders), repeater item (per-subfield bindings, row layout, padding/background) and the empty-state variant (array path, fallback message, a "when empty" behavior set to "render empty state card"). Mobile merges populated/empty into one example and exposes only the array-binding field.

**10 Field List Editor** (component reference 10 of 10). Three field-list variants as distinct layer entries: populated, missing-key (warning-tinted, dash placeholder for the missing value), and empty (dashed border, "+ Add First Field Pair"). Inspector: reorderable pair list with drag handles, 1/2-column layout setting, pair gap, a missing-value fallback text field; separate missing-key and empty-state panels. This screen's bottom status pill reads "Engine: Supported" where every sibling component-editor screen reads "Schema Valid," a wording inconsistency in the source design, not normalized here. Mobile drops reorder handles and the column control.

**11 Container and Section Editor.** Shares the same 3-island shell as 06 to 15. Section/Container/Text nesting shown via indentation only (no tree widget, no `aria-selected` on layer rows, an accessibility gap against the design system's own documented "Selected" state). Inspector exposes layout (width/height/direction/gap/alignment/justification) and box (padding/margin/background/border/radius/overflow) fields as plain text inputs for what are enum-like values, conflicting with this repository's own rule that guessable choices must be dropdowns, not free text.

**12 Layout Editor.** Row-with-Column/Stack-children example plus a separate 3-column grid example. Same free-text-for-enum gap as 11 (Direction, Alignment, Justification, "Child arrangement").

**13 Image and Media Editor.** The most capability-informative screen: five media node types (Logo, Image, Signature, QR Code, Barcode), each inspector panel carrying a literal support tag. Image: source/alt/width/height live; a "DESIGNED, NOT IMPLEMENTED" box disables Crop/Position and Corner Radius. Logo: binding key field labeled `createIconRegistry`; a visual icon picker is marked "FUTURE (Deferred)". Signature: an explicit banner, "deferred from Phase 7," with binding/border fields shown but disabled. QR Code and Barcode: payload/value binding fields are live; custom symbology/color/logo styling is marked "DESIGNED, NOT IMPLEMENTED" (base output is not claimed missing). The downloaded HTML for this screen contains a dangling markup fragment (a stray Symbology/Show-label input pair outside any object literal in the embedded script), flagged as a Stitch-side authoring artifact, not a design signal. Mobile: pill-tab switch between the five media types and two capability stat tiles ("Bound src: Supported", "Crop/Radius/Sig: Deferred").

**14 Header and Footer Editor.** Uniquely shows two stacked page previews to demonstrate per-page repetition. Header: page placement and a show-rule (styled as a binding input, `doc.showHeader == true`) marked "Supported"; "Odd/Even page rules: Requires Engine" marked "DESIGNED, NOT IMPLEMENTED". Footer: a counter-style dropdown (decimal, lower/upper roman, lower/upper alpha) marked "Supported"; start-offset and restart numbering marked "Not delivered". Mobile adds a 3-way All-Pages/First-Only/Last-Only selector with no corresponding support tag on the desktop screen.

**15 Document Elements Editor.** Six element types stacked in document order: Document Title ("FUTURE (Deferred): PDF Metadata/Tagged Outline"), Metadata Block (a "Date format" field styled like a binding input despite holding a static format string), Divider Rule, Spacer (24px, "Collapse at page top" set to Yes), Page Break ("Break mode: Always start new page", "Condition: Always", implying non-always conditions may be intended but none is demonstrated), Page Number (same counter-style dropdown as 14, same start-offset/restart gap). The canvas copy contains literal em dash characters ("Page Break, Forces New Page" rendered with a real U+2014 in the source), repeated on mobile.

**16 Document Preview.** A dedicated read-only preview, separate from the Document Designer: disabled page-prev/next ("Page 1 of 1"), working zoom (50 to 140 percent, 90 percent default desktop, 58 percent default mobile), "Return to Editor". Renders one full finished document under a visibly deeper paper shadow than the editor canvas. Does not expose a screen/print/pdf target switch, so whether it represents the `render` target or the `print`/`pdf` target specifically is unverified from the screen alone.

**17 Diagnostics.** A filter bar (All/Errors/Warnings/Info counts, `aria-pressed`), a re-run-check action, and diagnostic cards with a severity badge, title, longer description, a composite "Page N, Region (#nodeId)" location string, and an Inspect/Open-in-Designer link. Four sample diagnostics: a missing binding key, a repeater overflow risk, a long-header wrap risk, a hidden layer excluded from PDF output. No diagnostic code/id is shown anywhere in the UI.

**18 JSON Configuration.** A live schema-valid/invalid status badge, Validate/Revert/Apply-JSON (disabled while invalid) actions, an error-recovery banner with "Restore Last Valid," and a success banner confirming JSON apply integrates with the designer's undo/redo stack. Two tabs, Template Structure and Sample Runtime Data, each a plain textarea with no syntax highlighting. The embedded mockup script only runs `JSON.parse` for validation, not real schema validation. The sample content declares `"schemaVersion": "2.4"`, which does not match the real current schema version `1.1.0`; a placeholder-content mismatch in the design asset, not a signal to change the real schema version.

**19 Publish and Version History.** A 3-column summary (current status/version, a validation gate showing error count with a demo "Simulate Error" toggle, template id); a conditional "Publish blocked" banner that links directly to the Diagnostics screen, confirming publish is gated on zero diagnostic errors; a version history table (version, free-text change summary, saved-at, status, a Restore action) with 4 sample rows; one shared confirmation modal for both Publish and Restore. Restoring an old version explicitly creates a new draft. Version numbers shown are major.minor only, with no visible bump-type selector.

**20 Product States, Flows and Edge Cases.** A 4-tab reference sheet (not a layout) enumerating, by tab: Template Lifecycle (create modal with a machine id `ACT-CREATE-TEMPLATE`, the only empty-library and loading-skeleton states shown anywhere in the retrieved project, a delete-confirmation referencing an "active integrations" concept, an unsaved-changes guard); Designer Panels (page reordering, per-asset status including a failed-upload message, an unsupported-drop error: "Cannot nest Table inside a Text node"); Save/JSON/Publish (named states `STATE-SAVING`/`STATE-SAVED`/`STATE-SAVE-ERR`, a note that undo/redo tracks document mutations only, a local-recovery-draft-survives-refresh note, a JSON/visual single-source-of-truth conflict banner, named publish states including "Publishing v4.3... (Validating schema)" and "Published v4.3, Immutable snapshot created"); Responsive and Edge Cases (four named breakpoints, the last of which, "Mobile (<768px)," states editing should show a "Best on desktop" banner with preview-only access, directly contradicting the fully interactive mobile editor screens 01M to 19M retrieved in this same project; four edge cases: Locked Node, Hidden Node, Overflow Text/Table with auto-split on print/PDF, and Lost Connection implying offline edit queueing with no corresponding storage-port concept found elsewhere in the repository). Mobile (20M) restates four mobile-specific policies: single-panel-at-a-time drawers/sheets with selection-preserving dismiss, non-blocking save-failure retry with localStorage persistence, full-width confirmation sheets for destructive/dirty actions, and a "zero hover-only controls" requirement.

## 6. Screen relationship and navigation map

**Canonical screen/folder names found in the prototype's own navigation links:** `docstudio-5-editor/DocStudio5.html` (Document Designer, the return target for nearly every other screen), `component-library/ComponentLibrary.html`, `diagnostics/Diagnostics.html`, and one `editor-<name>/` folder per component editor: `editor-text`, `editor-table`, `editor-grid`, `editor-container`, `editor-repeater`, `editor-media`, `editor-layout`, `editor-header-footer`, `editor-document-elements`, `editor-field-list`.

**Shared shell.** Screens 04 and 06 to 15 (the ten component-reference editors) share one shell: a 3-island header (brand/breadcrumb, a horizontal nav strip linking every sibling editor, and a zoom/Library/Designer action island), the same 260px 5-tab left panel, the same single-page canvas with a floating context toolbar, the same bottom status pill, and the same 288px right inspector whose body is generated from a per-node-type schema table. This is one reusable parametrized shell, not ten bespoke screens.

**Primary entry points.** Template Library (01) is the application's outer entry point, opening a chosen template into the Document Designer (02). The Document Designer is the hub every other screen returns to.

**Navigation edges observed:**
- 01 -> 02 (open a template's card), 01 -> 03 (Components link), 01M -> 17M (a "Fix 1 Error" card action on a flagged template)
- 02 -> any of 04/06 to 15 (via Blocks or an inspector edit action, inferred), 02 -> 03 (Library button), 02 -> 16 (Preview), 02 -> 17/18 (bottom drawer tabs), 02 -> 19 (Publish)
- 03 -> each matching editor (Edit Ref links on mobile; by the shared nav bar on desktop), 03 -> 02 (back)
- every one of 04, 06 to 15 -> every sibling editor (shared nav strip) and -> 02 (Designer button) and -> 03 (Library button)
- 05 -> itself only (no outbound links observed beyond back-to-Designer)
- 16 -> 02 (Return to Editor)
- 17 -> 02 (Open in Designer / Back to Designer, per diagnostic)
- 18 -> 02 (Back to Designer)
- 19 -> 17 (the "Publish blocked" banner links directly to `diagnostics/Diagnostics.html`), 19 -> 02 (Back to Designer)
- 20 is a reference sheet, not a navigable product screen; it is read for its documented states/flows, not for navigation edges.

**Dialogs and drawers observed:** Create/Rename and Delete modals (01); a bottom drawer expanding to Diagnostics/JSON/Problems/Data (02 desktop); a bottom-sheet contextual inspector (02M and every "*M" editor); a shared Publish/Restore confirmation modal (19); a New Template modal with inline validation (20, Template Lifecycle tab); an unsaved-changes guard dialog (20).

**Return paths:** every component editor and every secondary screen (Diagnostics, JSON Configuration, Preview, Publish) returns to the Document Designer (02), which is the only screen with no single "back" target, consistent with it being the hub.

## 7. Known inconsistencies and open items found during retrieval

These are recorded here because they were discovered while reading the actual screen HTML, not assumed from a title. Historical findings are preserved below even where later resolved, with the resolution stated explicitly rather than the original finding deleted.

1. **Mobile interaction policy contradiction, resolved.** Screen 20's "Responsive and Edge Cases" tab states mobile (<768px) should be read-only preview with a "Best on desktop" banner for editing, while all 20 "*M" screens (01M to 20M) show fully interactive mobile editors. **Resolved by the owner: mobile is a fully interactive editor, using the same `Editor`/`Command`/document model as desktop, adapted for touch (tap-to-insert, single-panel drawers/sheets, no hover-only controls).** Screen 20's read-only statement is treated as a documentation inconsistency in the source design, not the adopted policy. See `docs/roadmap/docstudio-capability-expansion-roadmap.md` section 6, Stage 7, and `docs/roadmap/phase-9-ui-implementation-plan.md` phase 13.
2. **Em dash characters in source copy.** Present in at least every screen's `<title>` tag, the Document Elements desktop and mobile canvas text, and the mobile edge-cases "Save failed, Retry" string (shown here with a comma since this repository bans the character). Every one of these literal strings must be rewritten during implementation.
3. **Placeholder schema version mismatch.** Screen 18's sample JSON declares `"schemaVersion": "2.4"`; the real current schema version is `1.1.0`. Placeholder content only, not a signal to change the real version.
4. **Wording inconsistency.** Screen 10's status pill reads "Engine: Supported" where every sibling component-editor screen reads "Schema Valid." May signal two distinct status concepts (per-component engine support vs. document-level schema validity) that the real UI should represent separately rather than normalize away.
5. **Authoring artifact.** Screen 13's downloaded HTML contains a dangling markup fragment in its embedded script (a stray Symbology/Show-label input pair outside any object literal). A Stitch-side generation artifact, not a design signal.
6. **Accessibility gap versus the design system's own rules.** Screen 11's layer rows use manual class toggling with no `aria-selected`, and screens 11/12 render enum-like properties (Direction, Alignment, Justification) as free-text inputs, conflicting with this repository's own rule that guessable choices are dropdowns, not free text. Do not carry these two patterns into the real implementation; they are defects in the mockup, not intended UI.
7. **Capability claims that do not match the real schema.** Screen 14 claims "Odd/Even page rules: Requires Engine," but `src/core/template/types.ts`'s `RegionShow` already includes `'odd' | 'even'` and `src/core/rdt/regions.ts` already implements odd/even page matching. This is an existing engine capability the design underestimates; see `docs/design/stitch-screen-implementation-map.md`.
8. **Capability claims confirmed accurate against the real schema.** Screen 13's "Image crop/corner-radius: not implemented" and "Signature: deferred" claims are accurate: `ImageNode` in `src/core/template/types.ts` has only `src`, `alt`, `fit`; no `signature` node type exists anywhere in `src/core/template/types.ts`. Screen 14/15's "page-number start-offset/restart: not delivered" claim is accurate: `PageNumberNode` has only `format` and `counterStyle`.
9. **Undocumented existing engine capability.** `RepeaterNode` already has an `empty?: readonly TemplateNode[]` field (empty-state children), matching screen 09's empty-state repeater concept, but no existing file in `src/designer` (`list-edit.ts`, `table-templates.ts`, `factory.ts`) currently gives the author a dedicated way to populate or toggle it. This is UI implementation work against an existing engine capability, not an engine gap.
10. **Genuine engine gaps, now planned rather than excluded.** Image crop/position/corner-radius, a dedicated signature node type, QR/barcode custom color and logo overlay, page-number start-offset/restart, PDF outline/bookmarks, a dedicated Spacer or Page Break node type, and "collapse at page top" are all confirmed absent from `src/core/template/types.ts` on direct inspection. None of these is excluded from the product; each has a development plan in `docs/roadmap/docstudio-capability-expansion-roadmap.md`. One capability in this same inspection pass was found to already exist, correcting an earlier assumption: `src/server`'s `PdfFeatures.tagged` option already produces tagged, accessible PDF output by default, and `render()`'s `title`/`lang` options already carry PDF document-title and language metadata; neither needed new engine work.
