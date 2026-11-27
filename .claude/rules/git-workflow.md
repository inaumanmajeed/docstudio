# Git workflow rules

## Branches

- `main` is protected: pull requests required, required checks must pass, no direct pushes, no force pushes, no deletion.
- Phase branches: `phase/0-validation`, `phase/1-core`, `phase/2-renderer-pdf`, `phase/3-designer`, `phase/4-data-and-tables`, `phase/5-components-and-lifecycle`, `phase/6-integration-and-production`.
- Short-lived work branches use `<type>/<slug>` (for example `fix/table-header-repeat`), lowercase with hyphens.
- A phase branch starts from the latest approved `main`. Do not merge phase branches into each other. A later phase starts only after the earlier one is merged.

## Commits

Conventional Commits: `<type>(<scope>): <subject>` with types `feat fix docs test build ci refactor perf chore style revert`. Subject is short, specific and in the imperative. Scope is a lowercase module or area name (`core`, `render`, `designer`, `pdf`, `server`, `validation`, `policy`, `packaging`). One logical change per commit. Commit only after verification passes.

No authorship trailers. No references to tooling used to write the change.

## Pull requests

Title follows Conventional Commit format. Body uses `.github/pull_request_template.md`: phase, summary, motivation, changes, verification performed, test results, risks, breaking changes. Include real command output summaries.

Do not merge a pull request unless the user has explicitly authorized it and all required checks are green. Phase 0 is never merged automatically.

## Hygiene

- Review `git diff` and `git status` before every commit. No unrelated changes, no generated artifacts that are not intended, no secrets.
- Never rewrite published history. Never bypass hooks (`--no-verify`).
- Local hooks: `git config core.hooksPath .githooks`.
