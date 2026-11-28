# Phase 6, G5 report: deployment

Branch `phase/6-integration-and-production`. References: ADR 0034, `docs/reference/deployment.md`.

## Result

| Criterion                                           | Result       | Evidence                                                                                                                                                                                                  |
| --------------------------------------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Container file passes static checks                 | Pass         | `container.test.ts`: exact pinned base versions, numeric non-root user, health check, single port, data volume, no secrets, no comments, no latest tags, installs without scripts, safe build context     |
| The container has been built and run                | Not verified | No container runtime is available here; the standalone bundle (`pnpm run host:build`, then `node host-dist/index.mjs`) was started with a real configuration and answered 200 on `/healthz` and `/app.js` |
| Health and readiness answer correctly               | Pass         | `deploy.test.ts`: 200 on both with a working store; the handler test covers 503 when the readiness callback fails                                                                                         |
| Shutdown finishes running jobs                      | Pass         | A PDF job started in real Chromium completes with a valid PDF after `stop()` is called, and the listener then refuses connections                                                                         |
| Configuration errors fail fast with a clear message | Pass         | Eight invalid values each produce a named message that never echoes the value; the process does not listen; missing `DATA_DIR` exits 1                                                                    |
| Token authorization                                 | Pass         | Missing and wrong tokens get 401; the right token passes; comparison is constant time                                                                                                                     |

## Notes

- The example host bundle excludes Playwright and esbuild; the browser bundle is prebuilt and passed through `APP_BUNDLE`.
- Signal handling was verified through the programmatic `stop()`. Sending a console interrupt from a Windows shell does not exercise Node signal handlers, so the signal wiring in `examples/host/src/index.ts` is checked on Linux in the container step.
