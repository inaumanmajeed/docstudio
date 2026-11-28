# Phase 5, F4 report: publish and versions

Branch `phase/5-components-and-lifecycle`. References: ADR 0028.

## Result

| Criterion                                                                        | Result | Evidence                                                                                                                                                                                                                                                          |
| -------------------------------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Publishing creates the next version with a hash and notes                        | Pass   | `publish.browser.test.ts`: Check shows the next version, the previous version, the dependencies and the hash; Publish adds `card@1.1.0` with the notes and hash, lists it newest first and calls the host callback with the record                                |
| First publish is 1.0.0; unchanged content is refused                             | Pass   | A new component publishes as `1.0.0`; checking the same content again is refused as unchanged and the listing stays `1.0.0`                                                                                                                                       |
| Bad names, invalid components and dependency problems are refused with a message | Pass   | A name that is not valid, an invalid component (with its diagnostic pointers such as `/body/0/style/fontSize`), a dependency that is not in the library and a component that would depend on itself through another are each refused and the library is unchanged |
| Published versions open read only                                                | Pass   | A published version can be viewed as read-only JSON with its hash and the host is told through `onOpenVersion`; a designer opened with `readOnly` disables the name, publish, insert and toolbox controls                                                         |
| Every refusal leaves the library unchanged                                       | Pass   | Listings are compared after each refusal; `library.test.ts` also proves it for the model                                                                                                                                                                          |
| Publishing is only offered when editing a component                              | Pass   | In template mode the form is disabled with an explanation                                                                                                                                                                                                         |

## Notes

- The panel shows the hash without its `sha256:` prefix so the short form is informative.
- Whether the host stores the record is up to its `onPublish` callback; the memory library is the reference implementation only.
- The release notes are limited to 1,000 characters by the library.
