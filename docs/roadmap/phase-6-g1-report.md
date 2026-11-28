# Phase 6, G1 report: foundations

Branch `phase/6-integration-and-production`. References: ADR 0032 to 0035.

## Result

| Criterion                                                                       | Result | Evidence                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The memory adapter passes the conformance suite                                 | Pass   | `memory-storage.test.ts` runs `describeStorageConformance`: 17 cases over templates, components and assets plus 2 for the asset bridge                                                                        |
| Saves use revisions and a stale revision is refused                             | Pass   | Create with `0`, update with the read revision, `CONFLICT` for a stale revision, a second create, a missing template with a non-zero revision and a non-integer revision; the old value is kept               |
| Published component versions are immutable                                      | Pass   | Republish is `ALREADY_EXISTS` and keeps the first notes and template; returned copies cannot change the store; there is no update or delete operation in the port                                             |
| Ids, values and sizes are validated                                             | Pass   | Ten bad identifiers (empty, `..`, slashes, backslash, NUL, leading dot or dash, too long) are `INVALID_ID` on every operation; non-JSON is `INVALID_VALUE`; oversize is `TOO_LARGE`; item limits are enforced |
| Assets are stored exactly and validated                                         | Pass   | Bytes and media type round trip; unsupported types, mismatching content, empty and oversized assets are refused; returned bytes are copies                                                                    |
| The asset resolver returns exactly the stored bytes and nothing for unknown ids | Pass   | `assetResolverFor` loads the assets a document names (bounded to 200) and returns them synchronously; unknown ids and remote URLs resolve to nothing                                                          |
| ADRs                                                                            | Pass   | 0032 storage ports and adapters, 0033 host HTTP handler, 0034 deployment, 0035 release process                                                                                                                |

## Notes

- The conformance suite is a fixture other adapters reuse; the file system adapter in G2 runs it with a reopen step to prove persistence.
- Storage stays Node only inside `docstudio/server`; the browser entries and their budgets are unchanged.
