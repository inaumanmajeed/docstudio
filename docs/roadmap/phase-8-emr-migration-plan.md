# Phase 8 plan: EMR reference document migration (proposed)

Status: proposed only. Not started. Branch `phase/8-emr-migration` does not exist yet; it would be created by fast-forward from the accepted `phase/7-fidelity` once you authorize work to begin. No code, fixture or test for this phase exists in the repository. Nothing here is implementation; it is scope, carried out of `phase-7-plan.md`'s workstream 9 and its unmet exit criterion, recorded in `phase-7-report.md`'s disposition.

## Why this is its own phase

`phase-7-plan.md`'s exit criteria required each migrated EMR document to pass its comparison gate. That work was never started on `phase/7-fidelity`, by standing instruction not to begin it without being told to. Phase 7 was accepted for its document-fidelity capability scope with that criterion explicitly unmet, rather than carried forward as an open item inside an otherwise closed phase. This document gives the EMR migration its own scope, deliverables and acceptance criteria, separate from and dependent on the capability work phase 7 delivered.

## Objective

Migrate the hospital EMR frontend's reference documents (React PDF, 14 print hooks, a shared `src/pdf` library of about 22,000 lines in that external codebase) onto DocStudio templates, and prove each one by a visual comparison gate against its current output. This validates the capability work from phases 1 through 7 against a real, demanding document set; it does not add capabilities to `core`, `render` or `designer`.

## Generality rule carries over unchanged

Nothing in `core`, `render`, `designer` or any published subpath may name or assume a domain. The migration kit (inventory, data adapters, comparison gate) lives only under `examples/` as a private consumer, never under `src/`, matching `phase-7-plan.md`'s generality rule.

## Starting point

Gate S3 (`validation/phase-7/s3-emr-document`, `phase-7-plan.md`) already built one prescription-like reference document against an earlier state of the engine, rendered it, rasterized it and ranked five defects and 17 missing or workaround capabilities, each also needed by non-medical documents. Most of that list is now closed by the nine phase 7 capabilities (page regions and conditions, bound images, styled runs, checkbox, watermark, icons, page number formats, borders). Phase 8 starts by re-running that comparison against the capability set phase 7 actually shipped, not by repeating the audit from zero.

## Proposed scope

1. **Inventory.** List every EMR document type in the reference frontend's 14 print hooks, with its data shape and the DocStudio capabilities it needs. Flag any document that needs a capability phase 7 did not deliver (see `phase-7-report.md`'s "what is not in this phase" and the narrowed-scope list) as blocked, not silently worked around.
2. **Data adapters.** One adapter per document type, under `examples/`, mapping the EMR's existing data shape to the bound paths a DocStudio template expects. No adapter reaches into `core`, `render` or `designer`.
3. **Templates.** One DocStudio template per document type, built from the capabilities already in `src/core` and `src/render`. No schema change is in scope; a genuine gap found during migration is reported and scoped as its own follow-up, not patched inline.
4. **Comparison gate.** A rasterized, pixel or structural comparison between the EMR's current PDF output and DocStudio's output for each document, with a documented tolerance, the same discipline `testing.md` already requires for golden and PDF tests.
5. **Report.** A phase 8 completion report, in the same evidentiary form as `phase-6-report.md` and `phase-7-report.md`, showing each document's gate result.

## Explicitly out of scope

- Any new node type, schema property or public export. If migration surfaces a real gap, it is reported to you as a proposed capability, approved the same way every phase 7 capability was, and built as its own dated work, not folded into this phase.
- Any change to `main`, any release preparation, any version change.
- Any designer UI work, any `feat/website` update.
- Revisiting the deferred renderer-splitting investigation; it stays deferred unless its own stop condition is hit.

## Acceptance criteria

1. The inventory lists every EMR document type with its DocStudio capability dependencies and blocks any that phase 7 did not cover, rather than working around the gap.
2. Every in-scope document has a data adapter and a template, both under `examples/`.
3. Every in-scope document passes its comparison gate at the documented tolerance; a document that does not pass is reported as a named limitation, not silently dropped from the inventory.
4. `pnpm run verify` passes.
5. A phase 8 completion report with real evidence exists.
6. You accept the phase.

## Authorization

This plan is not authorization to begin. Starting phase 8 needs an explicit instruction from you, the same gate every phase 7 capability went through before its design doc became code.
