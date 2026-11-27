---
name: phase-execution
description: Execute a project phase from its approved scope in docs/roadmap/phases.md. Use when starting or continuing a numbered phase, to build a checklist, implement incrementally, verify, and prepare the completion report without scope creep.
---

# Phase execution

1. Identify the phase and read its section in `docs/roadmap/phases.md`. Note objective, features, deliverables, dependencies and exit criteria.
2. Confirm the branch is the matching `phase/<n>-<slug>` branch and that the previous phase has been accepted and this branch was fast-forwarded from it. If not, stop and report.
3. Write a checklist of deliverables and exit criteria. Keep it in the working notes and in the pull request description, not as a new planning document.
4. Implement in small vertical slices. For each slice: inspect existing code, make the smallest correct change, add tests, run the applicable checks (`test-and-verify` skill), review the diff, commit with a Conventional Commit.
5. Reject scope creep. If a task belongs to a later phase, note it in the report and move on.
6. When every exit criterion has evidence, run the full `pnpm run verify`, then prepare the completion report and push the phase branch. Do not open a pull request into `main`.
7. Report: what was built, evidence per exit criterion, deviations, risks, and a recommendation. Do not merge without explicit authorization.

Never skip an acceptance gate. Never mark a criterion met without an artifact or test result that shows it.
