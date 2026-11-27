---
name: architecture-review
description: Evaluate a proposed architectural change against the settled architecture. Use before changing package boundaries, the schema, the rendering approach, or adding a significant dependency.
---

# Architecture review

1. Read `CLAUDE.md`, `.claude/rules/architecture.md` and `docs/architecture/`. Determine whether the proposal is already covered or contradicts a settled decision.
2. State the actual problem with evidence: a failing test, a measurement, or a concrete impossibility. A preference is not a problem.
3. List the smallest change that solves it. Prefer configuration or a local fix over a structural one.
4. Assess impact on: dependency direction, security (see `.claude/rules/security.md`), maintainability, package boundaries, public API stability, bundle and runtime cost, licensing.
5. Do not redesign speculatively. Do not reopen settled decisions without step 2.
6. If the decision is material, write an ADR in `docs/decisions/NNNN-title.md` (Context, Decision, Consequences, Status).
7. Output: verdict (covered, accept, accept with changes, reject), the evidence, the minimal change, and the ADR path if any.
