# Phase 2, R5 report: PDF client and request contract

Branch `phase/2-renderer-pdf`. References: `docs/reference/pdf.md`.

## Result

| Criterion                       | Result | Evidence                                                                                                                                                                               |
| ------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request contract and validation | Pass   | `pdf/pdf.test.ts`: accepted forms, twelve rejected forms with pointers, prototype keys as unknown fields                                                                               |
| Client                          | Pass   | Post shape and headers, validation before any network call, size limits, error mapping with known-code filtering, unparseable and non-PDF bodies, response size cap, page count header |
| Never throws and leaks nothing  | Pass   | Transport failure and abort timeout map to `PDF_TRANSPORT_FAILED` without the underlying message; remote error text never surfaces                                                     |
| Header safety                   | Pass   | Invalid names, values with line breaks and a content-type override are dropped                                                                                                         |
| Browser safety                  | Pass   | The module imports core only; boundary policy and package check pass                                                                                                                   |

## Notes

- `isRdt` moved from `render` into `core` so both `render` and `pdf` can use it without a dependency between them; `render` no longer exports it.
- New codes `INVALID_PDF_REQUEST`, `PDF_TRANSPORT_FAILED`, `PDF_SERVER_ERROR`. The catalog test now supports asynchronous scenarios.
- Server-side codes (queue, timeout, render failure) arrive with the service in R6.
