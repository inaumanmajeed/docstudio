# Phase discipline

- Work only on the current phase scope in `docs/roadmap/phases.md`. Do not implement later-phase features, even partially.
- Phase 0 is validation. Spikes live in `validation/`, are labelled temporary, and are not production code. Do not grow a spike into a package.
- Do not change the template schema without an ADR. Phase 0 may propose schema findings; Phase 1 freezes them.
- Do not start phase N+1 until phase N is accepted by the user. Then advance its branch by fast-forward from the accepted phase N branch. Phases are never merged into `main`.
- Do not reopen settled architecture. A blocker needs a failing test or measurement that shows an actual impossibility.
- Gates are pass or fail with evidence. Never mark a gate passed without an artifact that demonstrates it. Use PASS, PASS WITH LIMITATIONS, FAIL or BLOCKED.
- Execute rather than re-plan. When a decision is ambiguous, choose the most sensible option, document it, and continue.
- Stop only when the work is complete, a defined gate fails after a bounded fix attempt, or an external blocker occurs.
