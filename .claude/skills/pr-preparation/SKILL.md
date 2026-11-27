---
name: pr-preparation
description: Prepare a clean, professional pull request between development branches, or a release pull request into main. Use when a work branch is ready for review.
---

# Pull request preparation

`main` receives only the published build. Pull requests into `main` come only from `release/<version>` branches and only with explicit authorization. All other pull requests target a phase branch.

1. Identify the base branch. If it is `main`, confirm the head is a `release/*` branch whose tree contains only the publishable build (`pnpm run policy:main -- <ref>`). Otherwise the base is the phase branch.
2. Review the diff against the base and `git status`. Remove unrelated changes and stray files.
3. Run `pnpm run verify` and record the actual results.
4. Confirm `pnpm run policy` passes (no comments, no em dashes, no prohibited references, no secrets) and that every commit message follows Conventional Commits: `pnpm run policy:commits -- --range <base>..HEAD`.
5. Write the title in Conventional Commit style and the body from `.github/pull_request_template.md`: phase, summary, motivation, changes, verification performed, test results, risks, breaking changes.
6. Create the pull request with `gh pr create --base <base>`. Wait for CI. Fix failures at the cause.
7. Never merge without explicit authorization.
