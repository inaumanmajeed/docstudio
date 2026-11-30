# Packaging rules

The product is one npm package named `docstudio`. This is permanent.

- The root `package.json` is the only publishable manifest. Every other `package.json` (examples, validation) is private and unscoped from `@docstudio`.
- Internal modules under `src/` are exposed only through the `exports` map: `.`, `./core`, `./render`, `./designer`, `./pdf`, `./server`, `./package.json`. Add a new entry point only through an ADR.
- ESM only. `sideEffects` is `false`. `files` is exactly `dist` and `README.md`.
- `./server` has a `node` target and a `null` default so that no browser bundle can resolve it.
- The root entry exposes core and render, plus the one-call `renderDocument` helper (ADR 0045). It must never pull in the designer, React, Playwright or Node built-ins.
- Runtime `dependencies` stay empty unless an ADR approves an entry in `scripts/policy/packaging-rules.ts`. React, React DOM and Playwright are optional peers and never installed implicitly.
- No install scripts (`preinstall`, `install`, `postinstall`) in the published package.
- Chromium is never bundled. The `pdf` entry is browser-safe and never imports Playwright.
- A change to exports, entry points or module boundaries requires `pnpm run package:check` to pass. It packs, installs into a clean project, resolves every subpath, type-checks under NodeNext and Bundler resolution, and inspects browser and Node bundles.
- Do not publish. Releases are a Phase 6 activity with explicit authorization, and the `private` flag is removed only then.
- `main` holds exactly the publishable build and nothing else (see `git-workflow.md`). The package check and the tarball content check define what that build is.
