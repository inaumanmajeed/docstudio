# Versioning and support policy

Status: proposed for the first release; confirm before publishing.

## Versioning

DocStudio follows semantic versioning for the public entry points `docstudio`, `docstudio/core`, `docstudio/render`, `docstudio/designer`, `docstudio/pdf` and `docstudio/server`. Anything not exported from an entry point is private and may change at any time.

- Patch: bug fixes and security fixes with no change to exports or output for valid input.
- Minor: new exports, new optional behaviour, new node types and registry additions that do not change existing documents.
- Major: removed or changed exports, changed rendered output for existing valid documents, removed support for a schema version.
- Until `1.0.0`, minor versions may include breaking changes, recorded in the changelog.

## Template schema

The template schema has its own version (`schemaVersion`). Every schema change ships with a migration so older templates open unchanged, and the engine migrates on read. A schema version stays supported through migration for at least two major package versions. Published component versions are immutable and pinned by consumers.

## Support

- The latest minor version receives bug and security fixes.
- The previous minor receives security fixes for three months after a new minor.
- Node 20.19 and later, React 18 and later (designer only), Playwright 1.50 and later (server only).

## Browser support

The designer is supported in Chromium, the browser of the pinned Playwright version. The renderer's PDF output is produced by Chromium on the server.

| Browser  | Designer browser tests (phase 7 measurement) | Status        |
| -------- | -------------------------------------------- | ------------- |
| Chromium | 294 of 294 pass                              | Supported     |
| Firefox  | 279 of 294 pass                              | Not supported |
| WebKit   | 267 of 294 pass                              | Not supported |

The 15 Firefox failures: 6 use Chrome's DevTools accessibility API, which other browsers do not offer (a limit of the test driver, not of the product); 6 are frame drag, resize and snap results that differ by 0.1 to 0.7 mm; 1 is Escape not cancelling a toolbox drag; 1 is a different drop target for a repeater; 1 is a 5 px horizontal overflow of the inspector at its minimum width, where Firefox draws wider scrollbars than the 5 px the designer styles. WebKit shows the same kinds of differences plus failures in several panels. Rendered documents (HTML and CSS) use only standard features, but they are verified only through Chromium.

## Security reports

Report vulnerabilities privately to the maintainers; do not open public issues for them. A fix is released as a patch and described in the changelog after users have had time to update.
