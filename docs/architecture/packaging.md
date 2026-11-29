# Packaging and distribution

DocStudio is published as ONE npm package, `docstudio`. Consumers install once and get one version number.

```
npm install docstudio
```

## Entry points

| Specifier                | Contents           | Environment    |
| ------------------------ | ------------------ | -------------- |
| `docstudio`              | core and render    | any            |
| `docstudio/core`         | core               | any            |
| `docstudio/render`       | render             | any            |
| `docstudio/designer`     | designer           | browser, React |
| `docstudio/pdf`          | PDF client surface | any            |
| `docstudio/server`       | PDF service        | Node only      |
| `docstudio/package.json` | manifest           | any            |

All other paths are unreachable through the `exports` map.

## Build

A single TypeScript build (`tsconfig.build.json`) compiles `src/` to unbundled ESM in `dist/` with declarations. Unbundled output keeps each module a separate file, so consumers' bundlers tree-shake per symbol and per entry point. The manifest sets `sideEffects: false`.

## Keeping the light entries light

- The only runtime dependency is `@cfworker/json-schema` (ADR 0008). Adding another needs an ADR and an entry in `scripts/policy/packaging-rules.ts`.
- `react`, `react-dom` and `playwright` are optional peers. Core-only consumers install none of them, and the workspace itself disables implicit peer installation.
- `docstudio/server` has a `node` target and a `null` default. Any resolution without the `node` condition, including browser bundles, fails with a resolution error, so server code cannot enter a browser bundle by accident.
- Chromium is never part of the package. Playwright downloads it separately in the server environment.
- No install scripts run on consumers.
- Only `dist` and the README are packed.

## Verification

`pnpm run package:check` builds, runs `npm pack`, installs the tarball into a clean project, and checks: tarball contents, publint results, absence of installed peers, runtime resolution of every entry point, rejection of internal and unknown paths, type resolution under NodeNext and Bundler, and browser and Node bundles for each entry point (contents, leaks, size). The report is written to `validation/artifacts/packaging/package-check.json`. The check runs in the `verify / build` job.

## Release

Nothing is published. The manifest is `private` until the release phase. Publishing requires explicit authorization.

`main` holds exactly the publishable build: `dist/`, `package.json`, `README.md` and a license file. A release branch assembles that content from a verified build, and only a release branch opens a pull request into `main`. `pnpm run policy:main` rejects any other file in `main`.
