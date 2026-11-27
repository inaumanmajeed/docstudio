# Phase 2, R6 report: the PDF service

Branch `phase/2-renderer-pdf`. References: `docs/reference/server.md`, `docs/reference/pdf.md`.

## Result

| Criterion             | Result       | Evidence                                                                                                                                                                                                                                                                                                               |
| --------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser lifecycle     | Pass         | `server/server.test.ts`: one browser reused, a fresh context per job, contexts always closed; relaunch after disconnect, crash and timeout; recycle after N jobs; clean shutdown                                                                                                                                       |
| Concurrency and queue | Pass         | Six jobs against concurrency 2 and queue 2: two running, two queued, two refused with 429; observed maximum concurrent printing is 2                                                                                                                                                                                   |
| Timeout               | Pass         | A hung page returns 504 within the limit, closes its context and recycles the browser                                                                                                                                                                                                                                  |
| Interception and CSP  | Pass         | The document request is fulfilled with the restrictive CSP header; five hostile request URLs (remote image, loopback, `file:`, same-origin path, `ftp:`) are aborted                                                                                                                                                   |
| Asset safety and SSRF | Pass         | 34 blocked address forms, 9 public forms allowed, 14 tricky URL forms rejected before lookup, mixed public and private resolutions rejected, pinned connection, redirects, wrong content types, oversize and failures rejected without echoing details; allowed remote images are prefetched and embedded as data URIs |
| No payload logging    | Pass         | Log entries have only id, status, ms, bytes and pages; titles and content never appear; failure messages never contain internal text                                                                                                                                                                                   |
| Request limits        | Pass         | Oversized request and PDF, invalid requests refused before any browser launch                                                                                                                                                                                                                                          |
| HTTP surface          | Pass         | PDF with page count and hardening headers over a real local server, 405, 415, 400, 413, 401, service failures mapped to statuses                                                                                                                                                                                       |
| Governance            | Pass locally | Reference document, catalog test and diagnostics document updated for five new codes                                                                                                                                                                                                                                   |

## Notes

- The service is exercised here against a fake browser that implements the same structural interface as Playwright; real Chromium behaviour is verified in R7. Playwright types are not part of the published declarations.
- Playwright, pdf.js, pixelmatch, a canvas and the Noto font packages are added as exact-pinned root dev dependencies for R7; none is a runtime dependency and the package check is unchanged.
- The `AssetResolver` gained an optional `resolveUrl` hook so the service can supply prefetched remote images without allowing the page itself to reach the network.
- A first draft of the 413 path destroyed the socket before the response was written; the handler now answers and then closes the connection.
- The R5 commit was pushed with a sort-order error in the diagnostics list test that failed CI; it was fixed in the next commit and my verification step now stops on a failing exit code.

- Declarations of the server module use structural request, response and server types so consumers need no Node type packages, and `playwright` is an external, optional peer for bundlers.
