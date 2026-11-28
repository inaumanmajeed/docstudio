# Phase 5, F1 report: foundations

Branch `phase/5-components-and-lifecycle`. References: ADR 0028 to 0031.

## Result

| Criterion                                                                               | Result | Evidence                                                                                                                                                                                                |
| --------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The memory library never changes or removes a published version                         | Pass   | `library.test.ts`: stored templates are deep frozen copies, mutating the caller's object afterwards changes nothing, republishing a version is refused and the listing is unchanged after every refusal |
| Version helpers agree with the core parser                                              | Pass   | Bumps always parse with `parseVersion`; sorting ignores invalid versions and compares numerically (`1.2.10` after `1.2.0`)                                                                              |
| `planPublish` refuses invalid, cyclic, unpinned, missing, unchanged and bad-name inputs | Pass   | Each case is tested; a component that is invalid in a host template (slots) is accepted as a component; the first version is `1.0.0`; a self reference and an indirect loop are refused                 |
| `findDependents` equals a brute force scan on generated catalogs                        | Pass   | 30 seeded catalogs compare the closure computed by repeated scanning with the BFS result; direct and transitive dependents are marked and the path through components is reported                       |
| `rewriteReferences` changes only the named reference and always yields a valid template | Pass   | Imports and nodes are rewritten, duplicates collapse, other references are untouched, the original is not mutated and the result validates; `referencesOf` equals core `extractDependencies`            |
| ADRs                                                                                    | Pass   | 0028 to 0031                                                                                                                                                                                            |

## Notes

- The core hash function returns a result object; `contentHash` wraps it and a template that cannot be hashed is refused.
- The library port is synchronous by design (ADR 0028); the host preloads it.
