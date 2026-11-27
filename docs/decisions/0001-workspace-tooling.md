# 0001: Workspace tooling

Status: accepted

## Context

The repository has one publishable package at the root, tooling members (examples, validation) and scripts. We need reproducible installs, strict TypeScript, linting, testing and CI without unnecessary tooling.

## Decision

- pnpm with a committed lockfile, Node 24, install scripts disabled except an explicit allowlist, and implicit peer installation disabled.
- No task runner (Turborepo, Nx). A single build and recursive pnpm scripts are enough at this size; revisit when build times justify caching.
- TypeScript 6.0.3. TypeScript 7 is available but the type-aware lint plugin declares support only below 6.1.
- ESLint with type-checked strict rules, Prettier, Vitest.
- CI actions pinned to commit SHAs (versions recorded in `docs/development/workflow.md`); a single `verify` workflow with one job per required check.
- Repository policy enforced by scripts under `scripts/policy` with their own tests, run locally, in editor hooks and in CI.

## Consequences

Fast installs and simple CI. Moving to TypeScript 7 requires a lint toolchain release that supports it.
