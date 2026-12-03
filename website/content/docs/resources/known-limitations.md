---
title: Known limitations
description: Documented limitations of DocStudio 0.2.0: Arabic and Urdu PDF text, host-supplied fonts, QR limits, browser coverage, designer scope and storage adapters.
updated: 2026-12-03
---

These limits are recorded by the project and apply to 0.2.0.

## Rendering and output

- Arabic and Urdu text in a PDF has a lossy text layer. Copy, search and accessibility of extracted text are degraded.
- Fonts are supplied by the host. The package ships none.
- Arabic and Urdu number and date formatting follows the runtime's `Intl` data. Digits come out Latin in the tested runtimes.
- QR codes use byte mode, error correction level M and versions 1 to 10, up to 213 bytes. They have not been tested with a physical scanner.
- Barcode values are limited to 80 characters and must fit the chosen format.
- One Chromium version is pinned in the project's own tests. A different Chromium can change PDF output slightly.
- The designer canvas and screen target show one continuous page and do not simulate page breaks. `{total}` shows 1 there.

## Templates and binding

- A repeater's `as` alias is accepted but unused.
- There is no per-binding missing-data override in schema 1.0.0.
- Grid cells cannot span rows or columns. Table cells cannot span rows.
- Fixed-region frames use physical left and top coordinates in both directions.

## Designer

- On-canvas text editing is not available.
- The layers panel renders every row of a very large tree.
- Component previews pass only top-level text, number, boolean and null sample props.
- Rollback re-pins references. A published component version cannot be unpublished or deleted.
- Read-only mode is a user interface state. A host must enforce it on storage.
- The component library port is synchronous, so a host preloads it.
- Browser tests run in Chromium. Firefox and Safari are not fully tested.
- A full accessibility audit with a screen reader has not been done.

## Server

- The file storage adapter supports one process per directory. No database adapter is provided.
- Authentication, authorization, TLS and rate limits are the responsibility of the host application.
- Custom host components are trusted code in the host's trust domain.

## Performance

- Hashing the compiled tree dominates compile time on very large documents and can be turned off. Traces contain data previews and are sensitive.
- Published figures come from one development machine, so measure on your own hardware.
