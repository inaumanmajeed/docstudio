---
description: Report current phase, branch, completed work, blockers and remaining gates
allowed-tools: Bash(git *), Bash(gh pr *), Bash(gh run *), Read, Grep
---

Gather facts with commands, do not guess:

1. `git branch --show-current`, `git status --short`, `git log --oneline main..HEAD`.
2. `gh pr list --head $(git branch --show-current)` and, if a pull request exists, `gh pr checks`.
3. Read `docs/roadmap/phases.md` and, for Phase 0, `docs/validation/phase-0-report.md`.

Report: current phase, branch state, completed deliverables, gate results so far, blockers, and the remaining work in order.
