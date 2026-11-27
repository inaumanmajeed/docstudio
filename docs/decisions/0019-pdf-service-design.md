# 0019: PDF service design

Status: accepted

## Context

Phase 2 delivers the HTML renderer, a browser-safe client and a Node service that prints the renderer's output with Chromium. The service handles untrusted documents, must bound its resources, must not leak content, and must not force Playwright types or Node types onto consumers of the published package.

## Decision

- **Wire contract.** The client sends the resolved document tree (the output of compile) and a small options object; the service renders it. Compile stays on the host or in the browser; rendering, assets and fonts are resolved on the service, never sent by the client. Validation is one shared function.
- **Injected browser launcher.** The service takes a `launchBrowser` function returning a structural `BrowserLike`. `launchPlaywright` is a convenience that dynamically imports the optional peer. This keeps Playwright out of the declarations, allows testing with a fake browser, and lets hosts choose flags and sandboxing.
- **One browser, one context per job.** A fresh context per job with downloads off and service workers blocked is closed on every path. The browser is recycled after a timeout, crash, disconnect or a configurable number of jobs.
- **The page cannot reach anything.** Every request in the context is aborted except one document request the service itself fulfills with the rendered HTML and a restrictive content security policy sent as a response header. Images and fonts are `data:` URIs.
- **Remote images are prefetched by the service, not loaded by the page.** Only addresses the host resolver allows are fetched, with https only, default port only, a check that every resolved address is public, the connection pinned to the checked address, no redirects, an image content type, a size cap and a timeout. The bytes are validated again by the renderer and embedded.
- **Bounded and quiet.** Concurrency, queue length, per-job time, request and output size are limits; failures return stable diagnostic codes with HTTP-style statuses and never include browser messages, content or paths; the log callback receives only job metadata.
- **Tagged PDFs by default.** Chromium's tagged output adds a structure tree and a language entry at about 25 percent more bytes and negligible time; it improves accessibility and is on unless disabled. It does not fix the Arabic and Urdu text layer (see the investigation in the Phase 2 report).
- **Structural declarations.** The HTTP helpers use structural request, response and server types so the declarations need no Node type packages.

## Consequences

- Hosts own authentication, TLS, rate limiting per client and font licensing.
- The service writes no files itself; Playwright's temporary Chromium profile lives in the operating system's temporary directory and is removed on close.
- Anything that needs the network from the page (remote fonts, remote stylesheets, scripts) is impossible by design.
