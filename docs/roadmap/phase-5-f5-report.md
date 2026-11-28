# Phase 5, F5 report: dependents, upgrade and rollback

Branch `phase/5-components-and-lifecycle`. References: ADR 0030.

## Result

| Criterion                                                               | Result | Evidence                                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dependents of a version are listed with transitive ones marked          | Pass   | `upgrade.browser.test.ts`: for `card@1.0.0` a template and a component are direct, a template using that component is shown as indirect "through wrap@1.0.0", unrelated templates are absent, and an unused version says nothing uses it |
| An upgrade preview shows the diagnostics before and after               | Pass   | A major upgrade shows no problems before, problems after and the new `UNKNOWN_SLOT` warning; the document is unchanged by the preview; `upgrade.test.ts` shows the reverse direction resolves it                                         |
| Upgrading or rolling back is one undo step and the template stays valid | Pass   | Upgrade, rollback, move all pins of a component and upgrade all to latest each apply one `replaceDocument` command; one undo restores the exact original document; results validate                                                      |
| Only the named reference changes                                        | Pass   | Other components stay pinned (`badge@1.0.0` in every case); `references` tests cover imports, nodes, duplicates and immutability; every instance of the exact reference moves together                                                   |
| Pin status                                                              | Pass   | Each pinned reference shows up to date, newer version available (with the version) or not in the library; the target list excludes the current version                                                                                   |
| A major publish shows its dependents first                              | Pass   | Checking a major bump shows the number of dependents of the previous version (three in the test, direct and transitive)                                                                                                                  |

## Notes

- The impact preview compiles the document with the library as the component store and compares diagnostics by code, path and message; in component mode it validates with props and slots allowed because a component cannot be compiled alone.
- A catalog is supplied by the host; library components are added automatically so hosts only provide templates.
