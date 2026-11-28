# 0034: Deployment

Status: accepted for Phase 6.

## Context

The PDF path needs Chromium through Playwright. Containers commonly cannot use the Chromium sandbox, and the service must be operable: health, readiness, shutdown and fail-fast configuration.

## Decision

- The reference container builds the example host from a pinned Node base, installs only production dependencies and the Playwright Chromium build with its system libraries, runs as a non-root user and exposes one port. It carries no secrets and no source maps.
- Configuration is by environment variables validated at startup; an invalid value stops the process with a clear message before anything listens.
- The server exposes `/healthz` (the process is up) and `/readyz` (storage is reachable and the PDF service has a browser or can launch one).
- On `SIGTERM` or `SIGINT` the server stops accepting connections, refuses queued jobs, waits for running jobs up to a bound and then closes the browser and the storage.
- Where the Chromium sandbox is unavailable the launch flag is passed explicitly and documented with the required hardening (non-root user, read-only file system, no capabilities); it is never the default.
- The container file can be checked statically here; building and running it needs a container runtime and is a verification step for the release checklist.

## Consequences

- Operators get one documented path and the limits already in the service apply.
- The container remains an example; hosts adapt it to their platform.
