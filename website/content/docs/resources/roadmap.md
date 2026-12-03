---
title: Roadmap
description: What DocStudio does not do yet and the open items its maintainers track, with an honest note that none of them has a committed date.
updated: 2026-12-03
---

DocStudio has no dated roadmap. This page lists known gaps recorded in the project's own review notes. Listing an item is not a promise to build it, and nothing here is scheduled.

## Stable commitments

- The template schema is at 1.0.0. Any schema change ships with a version bump and a migration, so older templates keep opening.
- HTML and CSS stay the canonical output, with Chromium as the PDF path and browser print as the fallback. There are no plans to build a separate layout engine.
- Public entry points follow semantic versioning, with the pre-1.0 caveat described in [requirements](/docs/getting-started/requirements).

## Known gaps

| Area      | Gap                                                                                                                     |
| --------- | ----------------------------------------------------------------------------------------------------------------------- |
| Designer  | On-canvas text editing is not available. Text is edited in the inspector                                                |
| Designer  | The layers panel does not virtualize very large trees                                                                   |
| Designer  | Firefox and Safari are not fully tested, and a full accessibility audit with a screen reader has not been done          |
| Rendering | Arabic and Urdu PDF text extraction is lossy                                                                            |
| Rendering | QR codes use byte mode, error correction level M and versions 1 to 10, and have not been tested with a physical scanner |
| Server    | Only a file adapter and a memory adapter are provided. There is no database storage adapter                             |
| Library   | There is no unpublish or delete for published component versions                                                        |

If one of these blocks you, say so in an [issue](https://github.com/inaumanmajeed/docstudio/issues). See [known limitations](/docs/resources/known-limitations) for the full list.
