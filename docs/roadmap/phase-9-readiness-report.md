# Phase 9: UI implementation readiness report

Prepared on the `phase/7-fidelity` branch. HEAD: `9da8d8f`, unchanged across all five revisions of this work.

**This is the fifth revision, dated 2026-12-11.** It records the owner's final decisions on the three items the fourth revision left open and gives this report one unambiguous current-status section (section 2), superseding every status statement in earlier revisions. Sections 3 onward are historical record, labeled as such, kept for traceability per the instruction not to silently delete prior findings.

## 1. What changed in this revision

The owner recorded three final decisions, verbatim:

1. **Signature representation:** reuse the existing `ImageNode` with signature-specific styling. No dedicated `SignatureNode`.
2. **Page-number restart:** section-level restart only. No document-level or page-region-level restart semantics.
3. **Additional PDF metadata:** no additional metadata fields are wanted. Keep the existing PDF metadata capabilities. No author, subject, or keywords fields.

These are recorded in `docs/roadmap/docstudio-capability-expansion-roadmap.md` sections 2.2, 2.4 and 2.5, in its section 4 Stage 0 decision register, and in the corresponding rows of `docs/design/stitch-screen-implementation-map.md` and `docs/roadmap/phase-9-ui-implementation-plan.md` phase 7. A stale reference in the capability roadmap's "Stage 0" milestone description (it said "the eight open questions," left over from before the third revision narrowed that list, while section 4 elsewhere already said "exactly three remain") was found and corrected to match the decision register's actual count. No other document contained a numeric count contradiction; the apparent inconsistency the task described was this one stale sentence plus several individual rows in three documents still phrased as pending, all now corrected.

## 2. Current status (supersedes all status statements in every earlier revision)

**Planning completeness: Complete.** Every Stitch capability across all 20 product areas remains classified (A to G) and accounted for in `docs/design/stitch-screen-implementation-map.md`, cross-referenced to `docs/roadmap/docstudio-capability-expansion-roadmap.md`. No capability was removed from either document in this revision; the three items affected by the owner's decisions were narrowed or reclassified, not deleted (signature: E to B; restart: scope fixed, stays D; metadata: E to G, an explicit exclusion).

**Owner decisions: three recorded, zero unresolved.** The decision register in `docstudio-capability-expansion-roadmap.md` section 4 tracks all eight questions Stage 0 ever carried across every revision: 3 resolved by this revision's owner decisions, 1 resolved by direct source/test verification in the fourth revision (corner radius, barcode format, QR level scoped small), 2 resolved by an already-recorded default (PDF outline granularity, the `break`/`StyleWhen` relationship), 1 host-owned (offline/reconnection policy), 1 no longer an open question (the `package.json` observation, not a scope decision). This audit re-examined every question from scratch rather than assuming the three named decisions were the only ones outstanding; no further genuinely unresolved scope decision was found.

**Technical readiness: engineering prerequisites and test gates remain and are unaffected by the owner decisions above.** Resolving an owner decision removes the decision-blocker on a capability; it does not remove the engineering work itself. Concretely: the signature control needs no schema change but still needs a new designer-level authoring affordance and its own test, both unbuilt. Page-number restart needs a new `SectionNode.restartPageNumber` field, its compiler validation, its render support, and a new test, all unbuilt; only the scope question is resolved. The PDF-metadata exclusion needs no further work by definition. Every other capability's technical prerequisites and test gates, listed in `docstudio-capability-expansion-roadmap.md` section 6.2's dependency table, are unchanged by this revision.

**Implementation authorization: not authorized.** This and all five revisions of this work are documentation and verification only. No implementation, engine, designer, UI, schema, compiler, renderer, PDF, or integration work has been authorized.

**Implementation status: not started.** No React component, no file under `src/`, no schema field, no compiler rule, no renderer behavior, no PDF-service behavior, no test file, and no package manifest was created, modified, or removed in this or any prior revision.

## 3. The two locked documents (confirmed, not reopened)

`docs/roadmap/docstudio-capability-expansion-roadmap.md` remains the authoritative engine capability scope. `docs/roadmap/phase-9-ui-implementation-plan.md` remains the authoritative delivery sequence. Both were updated in this revision to incorporate the three owner decisions; neither was reopened at the architecture or sequencing level. The governing dependency rule from the fourth revision is unchanged: engine capability change, then engine tests proving it, then verified output, then designer UI, then end-to-end UI/output tests, applied per capability. Independent UI work (classifications A/B, now including the signature control) proceeds on its own schedule; engine-dependent UI work waits on its own named milestone and test, never on a different capability's milestone, and never ships as a fake or permanently disabled stand-in for an in-scope feature.

`docs/roadmap/phase-9-ui-implementation-architecture.md` remains the owner-accepted architecture, not reopened. `docs/design/stitch-screen-implementation-map.md` remains the capability-to-screen traceability reference, updated for the three decisions. Neither document's acceptance or role changed in this revision.

Preserved without reopening, per the owner's explicit instruction: the single `docstudio` package architecture; the `src/designer` integration boundary; the `docstudio/designer` export; host ownership of the Template Library; fully interactive mobile editing; the bundled-WOFF2-preferred font direction; existing version-history behavior (the `notes` field); the screen-vs-print/PDF preview distinction; the internal-only status of the Engineering Handoff Specification Inspector. No new package, project, export, or rendering engine was introduced.

## 4. Repository state

Branch: `phase/7-fidelity`. HEAD before this revision: `9da8d8f`. HEAD after: `9da8d8f`, unchanged. `git status` shows no modified tracked file; the only untracked items are the Phase 9 documents. `git diff package.json` and `git status --short package.json` both show no change; `package.json` reads `"private": true` at line 4, matching the committed state, as it has at the end of every revision since the third. No `src/` file, test file, package manifest, dependency, GitHub workflow, or Git history was changed. No commit, push, merge, tag, or publish occurred during the preparation of this revision's documentation.

## 5. Historical record (superseded by section 2, preserved for traceability)

The following summarizes what prior revisions reported, so the decision trail remains visible. None of it is current; section 2 above is current.

- **Revision 1:** retrieved and inventoried all 40 Stitch screens and the design system; flagged four owner decisions and several open questions; concluded "NOT READY, BLOCKERS REMAIN."
- **Revision 2:** applied the owner's four decisions (mobile editing, Template Library ownership, font loading, version history); resolved several secondary open questions (Engineering Handoff Specification Inspector, Document Preview distinction, bump-type exposure); still concluded "NOT READY, BLOCKERS REMAIN" pending remaining specification questions.
- **Revision 3:** broadened scope so engine gaps are planned, not excluded; introduced the six-way classification (A to F); corrected two verification errors (PDF title/language/tagged output; spacer/page-break schema); narrowed the open-question count from a broader set to eight tracked Stage 0 questions, three of which were scope-affecting.
- **Revision 4:** resolved the sequencing contradiction ("stages run in parallel with phases") and the disabled/omitted-by-default contradiction with explicit per-capability dependency rules; found three further verification corrections (image corner radius, barcode symbology, the PDF-outline mechanism); added classification G (unused at that point); locked both roadmap documents with three named, narrowly scoped exceptions.
- **Revision 5 (this one):** the owner resolved those three exceptions; the decision register now accounts for all eight Stage 0 questions ever tracked, with zero unresolved owner decisions remaining.
