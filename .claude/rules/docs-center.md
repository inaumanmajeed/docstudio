# Documentation center rules

The documentation center is part of the product. It is served by the example host at `/docs` and is built from `docs/center/`. It must always describe what the code does today.

## Update the docs in the same change

Every change that affects what a user or a developer sees or calls updates the documentation in the same commit:

- A new or changed designer feature, control, shortcut, setting, panel, limit or behavior: update the matching article under `docs/center/ui-architecture/` and the guide under `docs/center/user-guide/`.
- A new node type or toolbox component: add it to `ui-components.md` and give it its own guide.
- A new, changed or removed public export, option or return shape: run `pnpm run docs:api`, add or update its purpose in `docs/center/api-notes.json` and update the developer articles and examples that use it.
- A fixed bug that changes behavior users rely on, or removes a limitation: update the article, the troubleshooting guide and the limits it mentions.
- A visual change to the designer: run `pnpm run docs:screenshots` and commit the new images in `docs/center/assets/`.
- A change to the template schema, expressions, configuration, rendering, PDF, storage or the host routes: update the matching page in `docs/reference/`, which the center includes.

## Rules for the content

1. Document only what exists. Mark anything unavailable as a limitation. Never describe planned work as current.
2. Check every claim against the code or a test. Run the example before you document it.
3. Code examples live in `examples/docs/src/` as real, type-checked files. Articles include them with a fenced block that has `file=<name>`. Add a test in `tests/docs/snippets.test.ts` that runs a new example.
4. Register every article in `docs/center/manifest.json`. The three primary sections are fixed: UI Architecture, User Guide, Developer Docs & API.
5. Follow the repository text rules: no em dashes, no comments, no references to authorship tooling, sentence case headings.
6. Keep the documentation code out of the published package. It lives in `examples/host` and `docs/`.

## Checks

`pnpm run docs:check` verifies the manifest, links, the generated API data, the coverage of toolbox components and exports, and the examples. It runs in `pnpm run verify` and in the test suite. A failing check means the docs are out of date: fix the docs, do not weaken the check.

## Before you finish

Ask: what changed for a reader? Then open `/docs` (run `pnpm run host`) and check the pages you touched.
