# 0033: Host HTTP handler

Status: accepted for Phase 6.

## Context

A host needs one backend that serves storage and the PDF service. The PDF service already has a request listener (ADR 0019); authentication, TLS and rate limits are the host's.

## Decision

- `createHostHandler` returns one Node request listener with JSON routes under `/api`: templates (list, get, save, delete), components (list, get, publish), assets (list, get, put, delete) and PDF rendering of a stored template with supplied data. It is typed structurally so the declarations need no Node type packages.
- Every request passes `authorize(request)` first; a false result is `401` with no detail. The handler never reads credentials itself.
- Bodies are limited by size and content type before parsing; wrong methods are `405`, wrong content types `415`, oversized bodies `413`.
- Storage errors map to stable statuses: `INVALID_ID` and `INVALID_VALUE` 400, `NOT_FOUND` 404, `CONFLICT` and `ALREADY_EXISTS` 409, `TOO_LARGE` 413, `LIMIT_EXCEEDED` 429, `IO_ERROR` 500. Error bodies contain only a code and a fixed message; internal messages, paths and document content are never included.
- Templates are validated on save with `validateTemplate`; components are validated as components. Invalid input is refused with diagnostics.
- Assets are served with their stored media type, `nosniff` and `no-store`; asset uploads are binary bodies with the declared type checked against the bytes.

## Consequences

- A host can mount the handler as is or compose its routes from the same ports.
- Authentication, TLS, rate limiting per client and CORS stay with the host.
