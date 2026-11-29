# docstudio/pdf

The browser-safe surface for requesting PDFs. It imports only core, uses no Node built-ins and no Playwright, and performs network access only through the `fetch` function you inject.

```ts
import { createPdfClient } from 'docstudio/pdf';
```

## Wire contract

The client sends `POST <endpoint>` with a JSON body `{ rdt, options? }` and expects `application/pdf` bytes. The service returns an optional `x-docstudio-pages` header with the page count. See [PDF client](article:ref-pdf) for statuses and limits.

## Reference

The sections below are generated from the exported source.
