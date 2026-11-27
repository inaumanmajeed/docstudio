# Development setup

The canonical project root is `/Users/nauman/Desktop/PDFBUILDER`. The GitHub repository is `document-studio`.

Requirements: Node.js 24 (see `.nvmrc`), pnpm 12 (pinned through the `packageManager` field), Git.

```bash
pnpm install --frozen-lockfile
git config core.hooksPath .githooks
pnpm --filter document-studio-validation exec playwright install chromium
pnpm run verify
```

## Tooling choices

- pnpm workspace for tooling members (`examples`, `validation`) around one publishable package at the root. A task runner was not adopted (ADR 0001).
- TypeScript 6.0. TypeScript 7 is not used yet because the lint toolchain declares support only below 6.1.
- ESLint (type-checked strict rules), Prettier, Vitest, esbuild and publint for packaging checks.
- Install scripts are disabled except for explicitly allowed packages (`allowBuilds` in `pnpm-workspace.yaml`). Peer dependencies are never installed implicitly (`autoInstallPeers: false`).

## Environment notes

Rendering tests use the Chromium build installed by Playwright and the fonts under `node_modules/@fontsource`. They do not depend on system fonts.
