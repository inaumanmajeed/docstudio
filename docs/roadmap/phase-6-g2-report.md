# Phase 6, G2 report: file system adapter

Branch `phase/6-integration-and-production`. References: ADR 0032.

## Result

| Criterion                                          | Result | Evidence                                                                                                                                                                                             |
| -------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Passes the same conformance suite                  | Pass   | `file-storage.test.ts` runs `describeStorageConformance` on temporary directories, including the reopen cases that prove persistence across instances                                                |
| A failed write does not corrupt the previous value | Pass   | Injected rename failure returns `IO_ERROR`, the stored revision and template are unchanged and no temporary file remains                                                                             |
| Concurrent saves are safe                          | Pass   | Eight simultaneous creates of one id produce one success and seven `CONFLICT` (per key serialization)                                                                                                |
| Ids cannot leave the directory                     | Pass   | Identifier validation plus a containment check on every path; hostile ids with separators and `..` write nothing outside the store                                                                   |
| Links outside the directory are never followed     | Pass   | A symbolic link inside the store is treated as not found, skipped by listings and not deletable; a store whose subdirectory is a link is refused at creation (skipped where links cannot be created) |
| Damaged files are reported safely                  | Pass   | A corrupt file gives `IO_ERROR` with a fixed message that contains no path; foreign files are ignored by listings                                                                                    |

## Notes

- Writes use an exclusive temporary file then rename, so readers see the old or the new value.
- Locking is within one process. Multiple processes sharing a directory are not supported; hosts needing that use a database adapter.
