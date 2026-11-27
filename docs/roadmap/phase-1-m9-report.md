# Phase 1, M9 report: composite expansion

Branch `phase/1-core`. Scope was M9 only. References: `docs/reference/composites.md`, ADR 0015.

## Result

All M9 criteria pass locally. Linux CI is recorded at the end.

| #   | Criterion                               | Result       | Evidence                                                                                                                                                                                                                                               |
| --- | --------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| I1  | `slot` node added with ADR              | Pass         | Schema, types, registry definition (leaf), semantic rule, schema test updated; slot rejected in a host template, accepted in a component                                                                                                               |
| I2  | Store port, missing, unpinned, throwing | Pass         | `composite.test.ts`: not found, unpinned, a throwing store whose message does not appear in diagnostics                                                                                                                                                |
| I3  | Loading once, migrated and validated    | Pass         | A counting store shows one read for three uses; invalid, unmigratable and nested-invalid components reported at the call site and omitted; page furniture warning                                                                                      |
| I4  | Expansion markers, ids, origins         | Pass         | Scope marker with props and ref, slot content marker, unique ids across three instances, origins `/body/0` and `card@1.0.0#/body/0`, unknown slot warning, missing slot empty, nested components with pass-through slots, header and footer, repeaters |
| I5  | Limits                                  | Pass         | Depth 8 passes and 12 fails with a clear message, direct and indirect cycles with the chain, node budget of 50 enforced with one diagnostic                                                                                                            |
| I6  | Dependencies and locks                  | Pass         | Dependencies from imports, nested slot content and page footer with flags; locks sorted, hash stable under key reordering and different when content differs                                                                                           |
| I7  | Robustness and performance              | Pass         | 150 generated templates expand deterministically without throwing; hostile names; benchmark and budget                                                                                                                                                 |
| I8  | Governance                              | Pass locally | Reference doc, ADR 0015, no comments                                                                                                                                                                                                                   |

## Benchmarks

Median, macOS x64, Node 24 (`validation/artifacts/benchmarks/core-m9-composite.json`): 2,000 instances of one component (10,000 expanded nodes) 12 ms; 200 distinct components with 10 uses each 40 ms. Budget: 400 ms for 2,000 instances.

## Findings and decisions

- **A schema addition was needed.** There was no way to mark where slot content goes inside a component. The `slot` node is the smallest addition; it is recorded in ADR 0015 and the schema version stays 1.0.0 because nothing has been released.
- **Scope markers instead of inlining.** Slot content must keep the caller's `$props`, so expansion preserves the boundary and compile switches scope. Substituting prop expressions into the body was rejected because it breaks `$parent` and `$index`.
- **Tests that needed type guards.** Two test helpers initially used type assertions; replaced with the structural guard.
- **Lint-driven destructuring.** Unused destructured keys were avoided by overriding `type` in the spread rather than discarding it.

New diagnostic codes: `COMPONENT_NOT_FOUND`, `COMPONENT_INVALID`, `UNPINNED_COMPONENT`, `COMPOSITE_CYCLE`, `UNKNOWN_SLOT`. No dependency change.

## CI

Linux CI run 46049900263 on `phase/1-core` (commit `8ade956`): all jobs succeeded.
