# 0007: main holds only the published build

Status: accepted

## Context

The project owner requires that `main` receives only the build that will be published, and no other code. The earlier plan delivered each phase to `main` through a pull request, which put source, tests, scripts and documentation on `main`.

## Decision

- `main` contains only the content `npm pack` would ship: `dist/`, `package.json`, `README.md` and a license file.
- Source, tests, scripts, documentation, workflows, configuration and validation work live on phase and work branches and never reach `main`.
- Phases are not merged into `main`. A phase is accepted by the user, and the next phase branch is advanced by fast-forward from the accepted phase branch.
- `main` changes only through an explicitly authorized release, assembled on a `release/<version>` branch. Only release branches open pull requests into `main`.
- Enforcement: the editor guard denies pushes to `main` and pull requests into `main` from other branches; `pnpm run policy:main` validates the tree of `origin/main` (in `verify` and in CI); the project contract and rules state the requirement as permanent.

## Consequences

- No Phase 0 pull request is opened. Phase 0 is delivered as a pushed branch and a report.
- The required status checks currently configured on `main` cannot be satisfied by a build-only pull request, because the workflows and tooling live on development branches. Release automation (Phase 6) must either run verification on the release branch before the pull request, or the protection rules are adjusted at that time with explicit authorization. No protection settings were changed now.
- GitHub rules that restrict file paths on push are not available on this plan, so the guard, the integrity check and review are the enforcement.
