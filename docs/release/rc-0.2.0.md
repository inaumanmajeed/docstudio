# Release candidate 0.2.0: checklist

Status: implemented and verified on the working tree of `feat/designer-ui-overhaul`. Nothing is published, pushed, tagged or merged. The development branch keeps `0.0.0` and `private`; the release branch sets the version.

## Scope

- Built-in designer actions (View, Print, Submit), `renderDocument` in `docstudio`, `printHtml` in `docstudio/pdf`.
- Designer UI polish round (accordions, tooltips, bind popover, theme drop-down, sliders, library panel).
- Public API trim: 56 internal designer exports removed, `onOpenVersion` removed. See `docs/development/api-audit-0.2.0.md` and ADR 0044.
- Library Insert follows the Header, Body and Footer target. JSON tab accepts props and slots in component mode. Component name rule documented correctly.

## Verification on the working tree

- [x] `pnpm run verify`: policy, main contents, licenses, format, lint, typecheck, 1,365 unit tests, 62 performance tests, docs check (26), build, package check (29 of 29), dependency audit (no known vulnerabilities)
- [x] Package check installs the packed tarball into a clean consumer: type-checks `Designer` with `actions`, `onSubmit`, `onView`, `onPrint`, `renderDocument` and `printHtml` under NodeNext and Bundler resolution, runs `renderDocument` in Node, and bundles the browser entries without Node built-ins, Playwright or the server module
- [x] Bundle sizes: designer 378,131 bytes minified (budget 384,000), render unchanged at 35,363, pdf 6,829 (budget 8,192), root 142,918 (budget 163,840)
- [x] Documentation screenshots regenerated and inspected

## Before releasing

- [ ] Owner reviews and commits the working tree (the three earlier commits are local only)
- [x] Owner approved ADR 0042 to 0045 on 2026-11-30
- [ ] Update `examples/integration/medical-report-studio` to the new actions after 0.2.0 is on the registry (it consumes the published package, so it stays on 0.1.0 until then)
- [ ] Create `release/0.2.0` from the verified commit, set version 0.2.0, remove `private`, update the changelog
- [ ] Rehearse: `pnpm run release:rehearse`
- [ ] Open the release pull request into `main` and wait for review
- [ ] Publish with the owner's one-time password, tag `v0.2.0`, create the GitHub release
- [ ] After publishing: install `docstudio@0.2.0` in a clean project and run the medical example

## Known limits

- View and Print are browser features. Server PDF files stay in `docstudio/server`.
- Submit is not disabled for a template with problems.
- Library Insert places an instance in the chosen region and the tests check the placement in the template. Rendering of a component instance inside the page header or footer was not separately inspected.
