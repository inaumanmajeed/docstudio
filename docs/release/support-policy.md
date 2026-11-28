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

## Security reports

Report vulnerabilities privately to the maintainers; do not open public issues for them. A fix is released as a patch and described in the changelog after users have had time to update.
