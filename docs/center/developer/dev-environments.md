# Supported environments and integration styles

## Core only

`docstudio/core` and `docstudio/render` are pure functions over JSON. They use no DOM, no Node built-ins and keep no global state, so they run unchanged in Node, browsers and web workers. Use them to validate templates, compile data into a resolved tree and produce HTML on a server or in the browser.

## With the designer

`docstudio/designer` is a React component and a headless editor. It needs React 18 or later and `@dnd-kit/core`. The headless editor (`createEditor`) works without React, in Node or a worker, which is useful for tests and automation.

## With the PDF service

`docstudio/server` runs on Node only and needs Playwright with Chromium. The `node` export condition resolves it; any other resolution, including browser bundles, fails so the server code cannot be bundled into a browser by accident.

`docstudio/pdf` is the browser-safe client. It sends a resolved tree to a PDF service and returns the bytes.

## Integration styles

| Style                         | Uses                   | Example                                 |
| ----------------------------- | ---------------------- | --------------------------------------- |
| Generate HTML on demand       | core, render           | An API that returns a rendered page     |
| Generate PDFs in your service | core, server           | A job that produces invoices            |
| Request PDFs from a browser   | core, pdf              | A web page that calls your PDF endpoint |
| Embed the editor              | core, render, designer | A template editor in your admin UI      |
| Full stack                    | all                    | The example host                        |

## Frameworks

The designer is plain React, so it works in any React application and bundler that handles ESM. The other modules are framework independent.
