# Phase 6 security review: host layer

Scope: storage ports and adapters, the host HTTP handler, the example host and the container file. Earlier reviews cover the core, renderer, PDF service and designer (`docs/architecture/security.md`, Phase 3 to 5 reviews).

## Threats and defences

| Threat                                             | Defence                                                                                                                                            | Test                                                                   |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Path traversal through identifiers                 | Identifier pattern allows no separators, dots at the start or control characters; every file path is also checked to be inside the store directory | `storage-conformance` bad id cases, `file-storage.test.ts` hostile ids |
| Following links out of the store                   | Entries are checked with `lstat`; links are treated as missing; a linked subdirectory refuses startup                                              | `file-storage.test.ts` link cases (skipped where links cannot be made) |
| Lost updates and silent overwrites                 | Revisions with `if-match`; stale save is 409; saves per id are serialized                                                                          | Conformance suite, concurrent save test, handler 409 tests             |
| Mutation of published components                   | No update or delete operation; republish refused; returned values are copies                                                                       | Conformance immutability cases                                         |
| Corrupt or partial writes                          | Exclusive temporary file then rename; failed write leaves the old value and removes the temporary file                                             | Failure injection test                                                 |
| Oversized input                                    | Body limits before parsing, template and asset size limits, item limits, notes length, component depth and count when rendering                    | Handler 413 tests, conformance limit tests                             |
| Hostile asset content                              | Allowed types are four raster images; bytes must match the declared type; served with `nosniff` and a sandbox policy                               | Handler asset tests                                                    |
| Unauthenticated access                             | `authorize` runs before every API route; constant time token comparison in the example; health endpoints return no data                            | Handler and `deploy.test.ts` authorization tests                       |
| Information leaks in errors                        | Fixed messages; storage messages, paths and exception text are never sent; a throwing authorizer gives a generic 500                               | Handler safety tests                                                   |
| Cross request asset leakage in PDF rendering       | Assets are loaded per request for the ids the document names, bounded to 200, and passed only to that render                                       | PDF route test with resolver assertions                                |
| Invalid or hostile templates reaching the renderer | Templates and components are validated on save, again on compile; the PDF service keeps its own isolation, CSP and request interception            | Handler validation tests, existing service tests                       |
| Chromium sandbox weakened by default               | The container never passes `--no-sandbox`; the option is explicit and documented with compensating controls                                        | `container.test.ts`                                                    |
| Container privilege and secrets                    | Numeric non-root user, pinned base image, no secrets or tokens in the file, install without scripts, build context excludes `.env` and `.git`      | `container.test.ts`                                                    |
| Configuration mistakes                             | Strict validation at startup; messages name the variable and never print its value                                                                 | `deploy.test.ts`                                                       |
| Shutdown losing work                               | Running jobs finish, queued jobs get 503, connections close after a grace period                                                                   | `deploy.test.ts` shutdown test                                         |

## Residual risks and host responsibilities

- Authentication, authorization per tenant, TLS, CORS and rate limiting per client are the host's. The example token is a single shared secret.
- The file adapter is single process. Two processes sharing a directory can interleave revisions.
- Custom host components are trusted code in the host trust domain.
- The page served by the example uses a content security policy that allows inline styles because the designer injects styles; a production host should review it.
- The container file has not been built or scanned in this environment.
- Dependency audit and license checks run in CI; no dependency was added in this phase.
