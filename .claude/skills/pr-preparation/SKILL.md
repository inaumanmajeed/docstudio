---
name: pr-preparation
description: Prepare a clean, professional pull request. Use when a phase or change is ready for review.
---

# Pull request preparation

1. Check the branch name and that it is based on current `main` (`git fetch`, `git merge-base`).
2. Review `git diff main...HEAD` and `git status`. Remove unrelated changes and stray files.
3. Run `pnpm run verify` and record the actual results.
4. Confirm `pnpm run policy` passes (no em dashes, no prohibited references, no secrets) and that every commit message follows Conventional Commits: `pnpm run policy:commits -- --range origin/main..HEAD`.
5. Write the title in Conventional Commit style and the body from `.github/pull_request_template.md`: phase, summary, motivation, changes, verification performed, test results, risks, breaking changes.
6. Create the pull request with `gh pr create --base main`. Wait for CI. Fix failures at the cause.
7. Never merge without explicit authorization. Phase 0 is never merged automatically.
