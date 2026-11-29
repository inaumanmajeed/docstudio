# Release candidate 0.1.0: readiness checklist

Status: ready for owner final approval. Nothing is published, tagged or merged.

## Candidate

| Item         | Value                                                                                                     |
| ------------ | --------------------------------------------------------------------------------------------------------- |
| Package      | `docstudio` 0.1.0 (the development branch keeps 0.0.0 and `private`; the release branch sets the version) |
| License      | MIT, copyright 2026 Nauman Majeed                                                                         |
| Branch       | `feat/designer-ui-overhaul`                                                                               |
| Pull request | Not opened. The agent guard blocks `gh pr create` outside release branches                                |
| GitHub CI    | Not run. The workflow triggers only on `phase/**` and `release/**` pushes and on pull requests            |

## Build

- [x] Full verification: `pnpm run verify` passes on the candidate commit (policy, main contents, licenses, format, lint, typecheck, 1,307 unit tests, 62 performance tests, docs check, build, package check 23/23, audit)
- [x] Performance tests pass when run in their own serial project (`pnpm run test:performance`)
- [x] Linux run in a container (Node 24.20, Chromium): 1,305 of 1,306 passed on commit `71ac284`; the one failure (ruler width at 390 px, caused by a 15 px classic scrollbar) is fixed in the test

## Designer

- [x] Component inspectors tested for every node type at three widths and the drawer widths
- [x] Drag and drop, zoom, rulers and snapping: covered by the existing browser suite on Chromium
- [x] Multi-selection: shared settings, mixed values and alignment, tested
- [x] Accessibility: names, ids, contrast and focus checked for the inspector, docs center and Medical Report Studio. Not a formal WCAG audit

## Rendering

- [x] HTML, print, PDF output and pagination verified by tests and by the 8 page long report
- [x] Header and footer font fallback fixed (Arial, Helvetica, sans-serif)
- [x] Class collisions in screen, print and pdf output fixed
- [ ] Arabic and Urdu text in PDF keeps a lossy text layer (accepted limitation C1)

## Integration

- [x] Medical Report Studio: 36 of 36 checks against the packed tarball
- [x] Consumer installation and public imports: 24 of 24 rehearsal checks
- [x] Findings reviewed in `examples/integration/medical-report-studio/FINDINGS.md`

## Production

- [x] Container builds (Node 24.20.0), starts healthy as uid 10001, renders PDFs, handles 8 concurrent jobs
- [x] SIGTERM during 6 in-flight renders: exit code 0 in 0.4 s, in-flight jobs answered 500 or 503
- [ ] Restart persistence and Chromium process cleanup were checked only coarsely

## Package

- [x] Metadata, license, README, keywords, repository, `publishConfig.access: public`
- [x] Tarball 227 KB, 327 files, only `dist`, `package.json`, `README.md`, `LICENSE`; no source, tests, source maps or workspace paths
- [x] Subpath exports, ESM only, type declarations; core, render and pdf browser bundles contain no React, Playwright or Node imports; `docstudio/server` is refused in a browser bundle
- [x] Name `docstudio` returns 404 on the registry (unclaimed); logged in as `inaumanmajeed`

## Security

- [x] Review of the branch diff: no high or medium findings; low items fixed (CSP frame-ancestors, prototype key guards, validated restore)
- [x] `pnpm audit`: no known vulnerabilities; licenses: MIT, Apache, BSD, ISC, OFL, and two MPL-2.0 development dependencies already on the exception list

## Release

- [x] Version 0.1.0 and MIT verified in the staged release tree by `pnpm run release:rehearse`
- [ ] Release notes: see `docs/release/changelog.md`
- [ ] Release branch, publish, tag and merge: not authorized

## Browser support

| Browser  | Result                         | Classification                                                                                                                                                        |
| -------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chromium | Full suite passes              | Supported                                                                                                                                                             |
| Firefox  | 238 of 254 designer tests pass | 6 use a Chromium-only accessibility API; the rest are drag precision differences of 0.1 to 0.9 mm and drag and drop automation differences. Not supported for release |
| WebKit   | 228 of 254 pass                | Same causes, plus Tab key behavior on macOS. Not supported for release                                                                                                |

## Known limitations

- Firefox and WebKit are not supported for the designer.
- Arabic and Urdu PDF text layer is lossy.
- The container image is 1.9 GB because it carries Chromium and system fonts.
- The designer size budget was raised twice (ADR 0040 and 0041).
- Print page numbers cannot be styled per element.
- GitHub CI has not run on the candidate.
