# Security model

Templates, data, assets and rich text are untrusted. The host application owns authentication, authorization and data access.

| Boundary          | Rule                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Template          | Declarative data only. No script. Styles pass a property whitelist with validated values.                                            |
| Expressions       | Closed function set, total functions, limits on depth, size and work. Never evaluates JavaScript.                                    |
| Paths             | Prototype keys rejected. Own-property lookup only.                                                                                   |
| HTML              | All text and attributes escaped. Rich text is a JSON schema, not HTML.                                                               |
| Assets            | Referenced by identifier, resolved by the host. Remote access only through an allowlist over `https`. SVG via `img` or sanitized.    |
| Custom components | Trusted host code in the host trust domain.                                                                                          |
| Designer preview  | Sandboxed iframe without scripts.                                                                                                    |
| PDF service       | Content Security Policy, request interception, non-root, no disk writes, limits on time, concurrency and queue, no payloads in logs. |
| Distribution      | One package, one pinned runtime dependency (@cfworker/json-schema), no install scripts, server entry unresolvable in browsers.       |
| Repository        | CI scans for secrets, enforces dependency licenses and runs a vulnerability audit.                                                   |

Resource limits are part of the contract: template size, node count, repeater expansion, image size, composite depth and compile time.

## Rendering and PDF (Phase 2)

The renderer escapes everything and serializes only whitelisted, validated styles. The PDF service gives the page no network or file access: one document request is fulfilled by the service under a restrictive content security policy, all others are aborted, and remote images are fetched by the service with address checks, pinning and size limits. See `docs/validation/phase-2-security-review.md` for the threat table, `docs/reference/server.md` for the limits and ADR 0019 for the design.
