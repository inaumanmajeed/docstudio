# 0035: Release process

Status: accepted for Phase 6.

## Context

`main` holds only the published build (ADR 0007), nothing is published without authorization, and the package is private until a release is authorized.

## Decision

- A release is prepared on a `release/<version>` branch that contains exactly what `npm pack` would ship: `dist`, `package.json`, `README.md` and a license file. The branch is built by a script from an accepted phase branch.
- Before authorization a verification script packs the build, checks the tarball contents, installs it into a clean project, resolves every subpath, type checks under both module resolutions and bundles the browser entries; the existing package check does this and the script adds the release specific checks (version, license present, no `private`, no install scripts, no source or test files).
- Versions follow semantic versioning. The first release is `1.0.0` only if you decide the public API is stable; the plan recommends starting at `0.1.0` and promoting after real use. Changes to the template schema follow the migration rules.
- The support policy is documented: the latest minor receives fixes; schema versions are supported through migrations.
- Publishing, tagging, creating the release branch on the remote, removing `private` and choosing the license need explicit authorization from the owner. The tooling prepares and verifies; it never publishes.

## Consequences

- A release is reproducible from a recorded commit and a checklist.
- Authorization is a deliberate step with a complete verification report in hand.
