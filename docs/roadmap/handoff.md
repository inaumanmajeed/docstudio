# Project handoff and status

Read this first in a new session. Last updated after Phase 6 acceptance.

## First action in a new session

The owner accepted Phase 6 without reviewing it and will review it separately. Open `owner-review.md`, present its items (release decisions, unverified items, product limitations, host limitations) and ask the owner to approve or change each one. Record the decisions in that file, commit and push. Do no release work before that review is finished.

## State in one paragraph

All seven roadmap phases (0 to 6) are built, verified and accepted by the owner. Nothing has been published and `main` holds only the placeholder published-build branch. The latest work is on `phase/6-integration-and-production` (last code commit `e9f67f6`, CI green, run 46134215871). The only remaining work is release: it needs decisions and explicit authorization from the owner.

## What exists

| Module   | Entry                | What it does                                                                                                                                    |
| -------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| core     | `docstudio/core`     | Template schema, validation, migrations, config, expressions, binding, components, compile to the resolved document tree (RDT)                  |
| render   | `docstudio/render`   | RDT to HTML and CSS for screen, print and pdf; fonts and assets                                                                                 |
| designer | `docstudio/designer` | React visual editor: canvas, toolbox, inspector, layers, history, data and expressions, tables, component library, publish, upgrade, migrations |
| pdf      | `docstudio/pdf`      | Browser-safe PDF client and request contract                                                                                                    |
| server   | `docstudio/server`   | Playwright and Chromium PDF service, storage ports with memory and file adapters, host HTTP handler                                             |

Other: `examples/host` (full example host with designer, file storage, real PDF, config, health, graceful shutdown, `Dockerfile`), `examples/playground`, `scripts/release-check.ts`, ADRs 0001 to 0035, references under `docs/reference/`, guides under `docs/guides/` and `docs/release/`.

Evidence per phase: `docs/roadmap/phase-N-report.md` and milestone reports. Phase 6 plan and report: `phase-6-plan.md`, `phase-6-report.md`.

## Branches

`phase/0-validation` to `phase/6-integration-and-production`, each advanced from the previous accepted one. `main` holds only the build that will be published and must not receive source. The default working branch for further work is `phase/6-integration-and-production` (or a short-lived branch from it).

## Pending: release (owner decisions)

1. **License:** package declares `UNLICENSED`, no license file. Owner chooses; a permissive license is expected.
2. **Package name:** confirm `docstudio` is free and owned on the registry.
3. **First version:** currently `0.0.0`; recommendation `0.1.0`.
4. **Authorization to publish:** nothing is created, tagged, merged to `main` or published without the owner saying so. Steps: `docs/release/checklist.md` and ADR 0035. `pnpm run release:check` lists the open blockers.
5. **Container verification:** `examples/host/Dockerfile` has only static checks. Build and run it where a container runtime exists, check `/healthz`, a PDF render and `SIGTERM` shutdown.

## Known limits

File adapter is one process per directory; example auth is a single shared token; browser tests run on Chromium only; accessibility checks use the Chromium accessibility tree, not a full audit (axe-core is MPL-2.0 and not allowed); the example page was not re-audited; designer entry size budget was raised to 307,200 bytes minified.

## Working rules (from CLAUDE.md, never relax)

No comments in code or config, no em dashes, no authorship or assistant references in text or commits, one npm package `docstudio`, nothing published without authorization, `main` only receives the publishable build. Commits are Conventional Commits with no attribution lines. Run `pnpm run policy`, `lint`, `typecheck`, tests before committing.

## Local environment notes (this owner's machine)

- Project root: `C:\Users\bih101936\Desktop\DESKTOP\docstudio`. Node 24.14.1 on Windows. `pnpm run build` and `package:check` do not work on Windows; use WSL: `~/ds` is a clone of the local repo, tools in `~/node/bin`; run `git fetch`, `git reset --hard origin/<branch>`, `corepack pnpm install --frozen-lockfile`, then `corepack pnpm run package:check`.
- `format:check` reports many files on Windows because of line endings; CI on Linux is the reference.
- GitHub CI runs on every push; watch with `gh run watch`.
- A live designer review server was started from the session scratchpad (port 4180); it dies with the machine session and is not part of the project.

## Next steps when asked

- "Release": walk the checklist, ask for the decisions above, never publish unprompted.
- "Fix or change something": branch from `phase/6-integration-and-production` as `<type>/<slug>`, open a pull request into the phase branch.
- New roadmap: there is none; any new phase needs a plan and an owner request.
