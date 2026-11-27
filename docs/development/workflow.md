# Development workflow

1. Work on the phase branch for the current phase. Never commit or push to `main`.
2. Read the phase scope in `docs/roadmap/phases.md`.
3. Make small changes with tests. Run `pnpm run verify` before committing.
4. Commit with Conventional Commits (`feat(core): ...`). The commit-msg hook validates the format.
5. Push the branch. CI runs `verify / policy`, `lint`, `typecheck`, `test`, `build` and `security` on every push to phase and release branches and on every pull request.
6. Present the completion report. The user accepts the phase; the next phase branch is advanced by fast-forward from it. Merge only after explicit approval and green checks, and only between development branches.

Branches: `phase/0-validation` through `phase/6-integration-and-production`, short-lived `<type>/<slug>` work branches, `release/<version>` branches for authorized releases, and `main`.

## The main branch

`main` contains only the build that will be published (`dist/`, `package.json`, `README.md`, a license file). No source or other code is ever pushed to it. See ADR 0007. `pnpm run policy:main` validates `origin/main` and runs in `verify` and CI.

## Repository policy

`pnpm run policy` and the `verify / policy` check enforce:

- no comments of any kind in code, scripts, workflows, configuration or Markdown (HTML comments);
- no em dash characters;
- no references to authorship tooling;
- no secrets;
- valid commit messages and branch names;
- repository structure (including the absence of a `packages` directory);
- module dependency direction and the single-package manifest rules.

The editor guard applies the same rules to files as they are written.

## CI action pins

Third-party actions are pinned to commit SHAs. Because comments are prohibited, the versions are recorded here.

| Action                  | Version | Commit                                   |
| ----------------------- | ------- | ---------------------------------------- |
| actions/checkout        | v7.0.1  | 3d3c42e5aac5ba805825da76410c181273ba90b1 |
| pnpm/action-setup       | v6.1.1  | 73e46992e05b19abd31f2f3c20e0e7370d762115 |
| actions/setup-node      | v7.1.0  | 949feb2413d6458794dcd2491c4babbbce0c15c1 |
| actions/upload-artifact | v7.0.2  | cf430e030ddbb5b0abf93d22962f4752f3646cd9 |
