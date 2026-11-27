# Git workflow rules

## The main branch (permanent rule)

`main` contains only the build that will be published: `dist/`, `package.json`, `README.md` and a license file, which is the content `npm pack` would ship. Nothing else is ever pushed to `main`: no source, tests, scripts, documentation, workflows, configuration, validation work or other code.

- Development happens only on phase and short-lived branches. Source never reaches `main`.
- `main` changes only through an explicitly authorized release. A release branch (`release/<version>`) holds the verified build output and is the only kind of branch that opens a pull request into `main`.
- Never push to `main`, never commit on `main`, never force push, never delete it. The editor guard denies these.
- `pnpm run policy:main` validates the tree of `origin/main` against this rule. It runs in `pnpm run verify` and in CI.
- `main` is also protected on GitHub: pull requests required, no force pushes, no deletion. The required status checks on `main` are a release-time concern, revisited when release automation is built.

## Branches

- Phase branches: `phase/0-validation`, `phase/1-core`, `phase/2-renderer-pdf`, `phase/3-designer`, `phase/4-data-and-tables`, `phase/5-components-and-lifecycle`, `phase/6-integration-and-production`.
- Short-lived work branches use `<type>/<slug>` (for example `fix/table-header-repeat`), lowercase with hyphens. They merge into their phase branch by pull request.
- A phase starts only after the previous phase is accepted by the user. Its branch is advanced by fast-forward from the accepted previous phase branch (`git merge --ff-only`), never by rewriting history.
- Phase work is delivered by pushing the phase branch and presenting the completion report. It is not delivered to `main`.

## Commits

Conventional Commits: `<type>(<scope>): <subject>` with types `feat fix docs test build ci refactor perf chore style revert`. Subject is short, specific and in the imperative. Scope is a lowercase module or area name (`core`, `render`, `designer`, `pdf`, `server`, `validation`, `policy`, `packaging`, `branding`). One logical change per commit. Commit only after verification passes.

No authorship trailers. No references to tooling used to write the change.

## Pull requests

Pull requests are used for work branches into phase branches, and for release branches into `main`. Title follows Conventional Commit format. Body uses `.github/pull_request_template.md`: phase, summary, motivation, changes, verification performed, test results, risks, breaking changes. Include real command output summaries.

Do not merge a pull request unless the user has explicitly authorized it and all required checks are green.

## Hygiene

- Review `git diff` and `git status` before every commit. No unrelated changes, no generated artifacts that are not intended, no secrets.
- Never rewrite published history. Never bypass hooks (`--no-verify`).
- Local hooks: `git config core.hooksPath .githooks`.
