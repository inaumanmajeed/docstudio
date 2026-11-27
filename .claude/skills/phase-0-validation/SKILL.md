---
name: phase-0-validation
description: Execute Phase 0 technical validation gates G1 to G8 with evidence. Use when running or continuing Phase 0.
---

# Phase 0 validation

Source of truth: `docs/validation/phase-0-plan.md`. Spikes live in `validation/` and are temporary.

For each gate G1 pagination, G2 right-to-left and fonts, G3 header and footer, G4 preview parity, G5 fixed layout precision, G6 expression engine, G7 dependency and license audit, G8 designer build-versus-adopt:

1. Build the smallest isolated spike that can falsify the gate.
2. Run it and save artifacts under `validation/artifacts/<gate>/`.
3. Record objective, procedure, expected, actual, evidence, findings, decision, risks, next action in `docs/validation/phase-0-report.md`.
4. Mark PASS, PASS WITH LIMITATIONS, FAIL or BLOCKED. No result without an artifact.
5. On failure: investigate, decide whether it is an implementation issue or an architectural limit, attempt one bounded fix, record evidence, decide. Do not redesign the architecture from one failure.
6. Write an ADR in `docs/decisions/` for decisions that affect architecture.
7. The final report ends with GO, CONDITIONAL GO or NO GO for Phase 1, based only on evidence, plus a Phase 1 checklist if GO.

Do not start Phase 1. Nothing from Phase 0 goes to `main`. Push the phase branch, present the report and stop for acceptance.
