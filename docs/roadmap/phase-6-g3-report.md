# Phase 6, G3 report: host HTTP handler

Branch `phase/6-integration-and-production`. References: ADR 0033, `docs/reference/host.md`.

## Result

| Criterion                                                 | Result               | Evidence                                                                                                                                                                                                                             |
| --------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Every route covered over a real HTTP server               | Pass                 | `host.test.ts` starts a real `http.Server` on an ephemeral port and calls the templates, components, assets, PDF and health routes with `fetch`                                                                                      |
| Success, validation, stale revision, not found            | Pass                 | Create, update, list and delete with `if-match`; invalid templates and components refused with diagnostics; 409 for a stale revision and a republish; 404 for missing items                                                          |
| Unauthorized, oversized, wrong content type, wrong method | Pass                 | 401 without a body, 413 for large JSON and assets, 415 for non JSON, 405 with the allowed methods, 400 for bad JSON and bad path encoding                                                                                            |
| The PDF route renders a stored template                   | Pass with limitation | The route loads the template and its pinned components, compiles with the request data, resolves stored assets per request and returns the service output; here the service is a stub, and the real Chromium path is exercised in G4 |
| No internal messages or paths in responses                | Pass                 | Error bodies carry fixed messages; a throwing authorizer yields a generic 500; asset responses are `nosniff` with a sandbox policy                                                                                                   |

## Changes outside the handler

- `PdfService.render` takes an optional per-request `AssetResolver`; existing service tests are unchanged and pass.
- `readBytes` was extracted from the PDF handler for binary bodies.
