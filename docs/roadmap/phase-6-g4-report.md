# Phase 6, G4 report: example host

Branch `phase/6-integration-and-production`. References: ADR 0032, ADR 0033, `docs/reference/host.md`.

## Result

| Criterion                                                    | Result               | Evidence                                                                                                                                                                                        |
| ------------------------------------------------------------ | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The example persists and serves everything through the ports | Pass                 | `examples/host/src/server.ts` wires the file adapter, the real PDF service and the host handler; `tests/host/host.e2e.test.ts` stores an asset, a component and a template through the HTTP API |
| A real PDF comes back end to end                             | Pass                 | Real Chromium renders the stored template with its pinned component, data and stored image; the extracted text contains `Hello Ada` and `Component line`                                        |
| The browser application saves, reloads and downloads         | Pass                 | In Chromium the example page embeds the designer, saves to the server (revision 2), reloads, and the Download PDF button yields a PDF whose text is `Hello Ada`; no page errors                 |
| Stale saves are refused                                      | Pass                 | A save with an old `if-match` revision returns 409                                                                                                                                              |
| Publishing from the designer reaches the server              | Pass with limitation | `onPublish` posts to `/api/components`; the server side is covered by the API test, the designer publish form itself is covered by the Phase 5 browser tests and is not driven again here       |

## Notes

- The example is a fixture under `examples/host` and has no manifest of its own, so the workspace and the lockfile are unchanged.
- The page is served by the example, not by the host handler; the application bundle is built on first request with esbuild.
- The example client sends an optional bearer token taken from the page address for the authorization hook; a real host would use its own session mechanism.
