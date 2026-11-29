# Host integration overview

A **host** is the application that embeds DocStudio. It decides where templates live, who may edit them and how PDFs are produced. The package gives you the pieces. The example host in the repository (`examples/host`) shows one way to assemble them.

## What the package provides

| Piece                          | Module               | Purpose                                                        |
| ------------------------------ | -------------------- | -------------------------------------------------------------- |
| Storage ports and two adapters | `docstudio/server`   | Templates with revisions, immutable component versions, assets |
| HTTP handler                   | `docstudio/server`   | The `/api` routes for templates, components, assets and PDF    |
| PDF service                    | `docstudio/server`   | Chromium rendering with a queue, limits and isolation          |
| PDF client                     | `docstudio/pdf`      | Request a PDF from a browser                                   |
| Designer                       | `docstudio/designer` | The editor, with callbacks for saving and publishing           |

## What the example host adds

These parts belong to the example, not to the package, and you replace them in your own application:

- the HTML page, the dark action bar (Save to server, Download PDF, Documentation) and the status text,
- a single template named `main`,
- a bearer token check, set with an environment variable,
- an esbuild step that bundles the designer into the page,
- this documentation center, served at `/docs`.

## Authentication and authorization

The handler calls your `authorize(request)` function before every `/api` route. A false result gives `401` with no body. Authentication (who is this), authorization (what may they do), TLS, CORS and per-client rate limits are the host's responsibility.

## Template lifecycle

1. The designer loads a template from your storage and edits it in memory.
2. Your save callback writes it with the revision it was loaded with. A stale revision is a conflict.
3. To produce a document, the host loads the template and its pinned components, compiles with real data and renders, either to HTML or through the PDF service.

## Components and assets

Published component versions are immutable. Assets (PNG, JPEG, GIF, WebP) are referenced from templates as `asset:<id>`. The host maps identifiers to bytes.

## Error handling

Storage functions return `{ ok: false, code, message }` instead of throwing. HTTP errors use fixed messages and never include storage paths, browser messages or document content.

## Deployment

The example host ships a Dockerfile and reads its settings from environment variables. See [Deployment](article:ref-deployment).

Reference: [Storage and host handler](article:ref-host), [PDF service](article:ref-server).
