---
description: Check pull request readiness for the current branch
allowed-tools: Bash(git *), Bash(gh pr *), Bash(gh run *), Bash(pnpm run *)
---

Use the pr-preparation skill without creating the pull request. Remember that `main` receives only the published build. Run: branch and base check, diff review, `pnpm run verify`, `pnpm run policy:commits -- --range origin/main..HEAD`, and `gh pr checks` if a pull request exists. Report readiness as READY or NOT READY with the specific blockers.
