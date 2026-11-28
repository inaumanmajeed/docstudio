# Deployment and operations (Phase 6)

The example host in `examples/host` is the reference deployment: file storage, the PDF service and the host handler behind one Node process, plus the designer page. Decision: ADR 0034.

## Configuration

Environment variables are validated at startup. Any invalid value prints `configuration error: <NAME> ...` lines (never the value) and the process exits with code 1 before listening.

| Variable              | Default     | Meaning                                                                                                   |
| --------------------- | ----------- | --------------------------------------------------------------------------------------------------------- |
| `DATA_DIR`            | required    | Storage directory (templates, components, assets). One process per directory                              |
| `HOST`                | `127.0.0.1` | Listen address. The container sets `0.0.0.0`                                                              |
| `PORT`                | `8080`      | Listen port, 1 to 65535                                                                                   |
| `API_TOKEN`           | unset       | When set (16 to 256 visible ASCII characters), every `/api` request needs `Authorization: Bearer <token>` |
| `PDF_CONCURRENCY`     | `2`         | Jobs rendering at once, 1 to 16                                                                           |
| `PDF_QUEUE`           | `16`        | Jobs waiting, 0 to 1000; more are refused with 429                                                        |
| `PDF_TIMEOUT_MS`      | `60000`     | Per job limit, 1,000 to 300,000                                                                           |
| `CHROMIUM_NO_SANDBOX` | `false`     | `true` passes `--no-sandbox`; only for containers that cannot use the sandbox                             |
| `SHUTDOWN_GRACE_MS`   | `20000`     | Time to let connections finish at shutdown, 0 to 120,000                                                  |
| `APP_BUNDLE`          | unset       | Path to a prebuilt browser bundle; otherwise it is built on first request                                 |

The token is a single shared secret meant for the example and for service to service use. A production host supplies its own `authorize` function (sessions, OIDC) and TLS termination.

## Endpoints

`GET /healthz` answers 200 while the process runs. `GET /readyz` answers 200 when storage can be listed and 503 otherwise. Neither needs authorization and neither returns details.

## Shutdown

On `SIGTERM` or `SIGINT` the server stops accepting connections and closes idle ones, queued PDF jobs are refused with 503, running jobs finish, the browser closes and the process exits. After `SHUTDOWN_GRACE_MS` remaining connections are closed. `tests/host/deploy.test.ts` proves a running job completes and later connections are refused.

## Container

`examples/host/Dockerfile` builds the bundle with `pnpm run host:build` (output in `host-dist/`), then installs Playwright and Chromium with system libraries in a second stage. It pins the Node image to an exact version, runs as numeric user 10001, exposes port 8080, mounts `/data` as a volume and declares a health check. It contains no secrets.

```text
docker build -f examples/host/Dockerfile -t docstudio-host .
docker run --rm -p 8080:8080 -v docstudio-data:/data -e API_TOKEN=<token> docstudio-host
```

Chromium's sandbox needs either user namespaces or extra privileges that many platforms deny. If launching fails with a sandbox error, set `CHROMIUM_NO_SANDBOX=true` and compensate: non-root user, read-only root file system, `--cap-drop ALL`, no network except what the host needs, and a seccomp profile. The setting is off by default and the container file never enables it.

Status: the container file is checked statically (`tests/host/container.test.ts`). It has not been built or run in this environment because no container runtime is available; building and running it is a release checklist step.

## Operations

- **Limits.** The PDF limits, storage limits and body limits are the defaults in `host.md` and `pdf.md`; raise them deliberately.
- **Logging.** The service logs only job id, status, duration, size and pages. The example writes nothing else; add request logging in the host without bodies.
- **Backups.** Copy `DATA_DIR` while the process runs; each file is replaced atomically, so a copy contains complete files. Published component versions never change, so incremental backups are safe.
- **Upgrades.** Stop the process (graceful shutdown), start the new version on the same directory. Templates are migrated on read by the engine; stored files are not rewritten until saved.
- **Scaling.** One process owns a storage directory. Scale PDF capacity by running the PDF service separately or by using a storage adapter backed by a database.
