# Roadmap

Each phase is developed on its own branch. A phase is accepted by the user, and the next phase branch is then advanced by fast-forward from it. Phases are never merged into `main`, which receives only the published build at an authorized release. Durations are rough estimates for 2 to 3 engineers.

| Phase | Branch                               | Scope                                                                                                                                            | Estimate |
| ----- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 0     | `phase/0-validation`                 | Technical validation gates G1 to G8, single-package packaging validation, repository infrastructure, CI, governance                              | 2 weeks  |
| 1     | `phase/1-core`                       | Schema, validation, config, binding, expressions, registry, compile, RDT, migrations (`src/core`)                                                | 4 weeks  |
| 2     | `phase/2-renderer-pdf`               | HTML renderer, page styles, header and footer, pagination, PDF service and client, print, RTL, PDF tests (`src/render`, `src/pdf`, `src/server`) | 4 weeks  |
| 3     | `phase/3-designer`                   | Designer shell, canvas, toolbox, inspector, layers, drag and drop, fixed regions, undo and redo, JSON view (`src/designer`)                      | 6 weeks  |
| 4     | `phase/4-data-and-tables`            | Binding UI, sample data, repeaters, table designer, calculations, conditions, formatting                                                         | 4 weeks  |
| 5     | `phase/5-components-and-lifecycle`   | Component library, composites, versioning, dependents, publish, rollback, migrations UX                                                          | 4 weeks  |
| 6     | `phase/6-integration-and-production` | Host integration, storage adapters, assets, service deployment, security review, performance, documentation, first release preparation           | 4 weeks  |

Phase 1 is planned in detail in `phase-1-plan.md`. Status: accepted; evidence in `phase-1-report.md`. Phase 2 is planned in `phase-2-plan.md`. Status: accepted; evidence in `phase-2-report.md`. Phase 3 is planned in `phase-3-plan.md`. Status: implemented and verified on `phase/3-designer`, awaiting acceptance; evidence in `phase-3-report.md`. Phases 3, 4 and 5 are accepted. Phase 6 is accepted (`phase-6-plan.md`, `phase-6-report.md`). All roadmap phases are complete; the remaining work is release, described in `handoff.md` and `docs/release/checklist.md`.

## Phase 0 gates

G1 pagination and flow layout, G2 right-to-left and fonts, G3 header and footer strategy, G4 preview and PDF parity, G5 fixed layout precision, G6 expression engine, G7 dependency and license audit, G8 designer build-versus-adopt. Packaging of the single package is validated by `pnpm run package:check`. Details: `../validation/phase-0-plan.md`.

## Exit criteria

A phase is complete when its deliverables exist, its tests pass in CI, its report contains evidence, and the user has accepted it.
