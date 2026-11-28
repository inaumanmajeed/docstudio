# Release checklist

Governed by ADR 0035. Nothing here is performed without explicit authorization from the owner. The tooling prepares and verifies; it never publishes.

## Decisions required from the owner

| Decision                  | Current state                           | Needed                                                        |
| ------------------------- | --------------------------------------- | ------------------------------------------------------------- |
| License                   | `UNLICENSED`, no license file           | Choose a license and supply the text                          |
| Package name and registry | `docstudio`, availability not confirmed | Confirm the name is free and owned by the publishing account  |
| First version             | `0.0.0`                                 | Choose `0.1.0` (recommended) or `1.0.0`                       |
| Authorization to publish  | Not given                               | Explicit instruction to create the release branch and publish |

## Verification before authorization

1. Accepted phase branch is the base; `pnpm run verify` passes locally and Linux CI is green on the exact commit.
2. `pnpm run release:check` shows every check passing; its open decisions list matches the table above.
3. `pnpm run package:check` passes and the size budgets hold.
4. The container file builds and the container starts, answers `/healthz`, renders a PDF and shuts down on `SIGTERM` on a machine with a container runtime (not yet performed).
5. The documentation is current: README, getting started, references, changelog and support policy.
6. A clean consumer project installs the tarball, imports every entry point and type checks (covered by `package:check`).

## Release steps (after authorization)

1. Create `release/<version>` from the verified commit.
2. In that branch only: set the version, remove `private`, set the license, add the license file, update the changelog.
3. Run `pnpm run release:check --strict` (all checks pass and no open decisions) and `pnpm run package:check`.
4. Open a pull request from the release branch into `main` containing only the published build files; merge only with explicit authorization and green checks.
5. Publish from the release branch with provenance enabled, then tag the commit.
6. Record the release in the changelog and in a completion note.

## After the release

- Verify installation from the registry in a clean project.
- Open the next development branch from the accepted phase branch.
