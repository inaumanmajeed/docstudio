# Medical Report Studio

A standalone React application that consumes the `docstudio` package from its packed tarball, the same way an external project would. It embeds the real designer, binds the report to patient data, previews it, saves the template and exports a real PDF.

It does not import any DocStudio source file. Everything comes from the public entry points `docstudio/core`, `docstudio/designer`, `docstudio/render`, `docstudio/pdf` and `docstudio/server`.

## Run it

From the repository root:

```bash
pnpm install --frozen-lockfile
pnpm run medical:setup
pnpm run medical:dev
```

`medical:setup` builds the package, packs it into `.vendor/docstudio.tgz` and installs it into this folder with npm. Open http://127.0.0.1:5174.

Other commands:

```bash
pnpm run medical:typecheck
pnpm run medical:e2e
```

`medical:e2e` starts the server, drives the app in Chromium and checks 30 behaviors, including the console log, the JSON panel, the clipboard and the PDF text of three samples. Screenshots are written to `screenshots/` and PDFs to `artifacts/`.

Chromium for Playwright must be installed once: `npx playwright install chromium`.

## What the app does

| Action            | Implementation                                                                                                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Design the report | `Designer` with an editor from `createEditor` and `createDefaultRegistry`                                                                                                             |
| Template name     | `editor.execute({ kind: 'set', target: { kind: 'template' }, ... })`                                                                                                                  |
| Save Template     | `editor.getState().document`, logged with `console.log("DocStudio Medical Report Template:", template)`, shown in the JSON panel, stored in `localStorage`, then `editor.markSaved()` |
| Copy JSON         | `navigator.clipboard.writeText` of exactly the displayed text                                                                                                                         |
| Preview           | `compile` then `render(tree, { target: 'print' })` into a sandboxed iframe                                                                                                            |
| Download PDF      | `compile`, then `createPdfClient` posts the resolved tree to `/api/pdf`, served by `createPdfService` and `createPdfHandler` from `docstudio/server`                                  |
| Reset             | `editor.execute({ kind: 'replaceDocument', document })`, which is undoable                                                                                                            |
| Unsaved state     | `editor.subscribe` and `state.dirty` through `useSyncExternalStore`                                                                                                                   |

The template is plain JSON in `src/report-template.ts`. Every patient value is a data binding, so one template serves any report. Three samples in `src/sample-data.ts` exercise normal, long (8 pages, 64 table rows) and missing data.

## Layout

```
src/report-template.ts   the template
src/sample-data.ts       standard, long and missing data
src/App.tsx              host UI around the designer
src/pdf.ts               compile and PDF client
server/index.ts          static server and PDF service
e2e/run.ts               browser workflow test
FINDINGS.md              integration findings
```

## Notes

- Register the font families the template uses with the PDF service, as `server/index.ts` does for Noto Sans. Without a registered font the PDF falls back to browser defaults.
- This folder is private and is not part of the published package. It is excluded from the root lint and type check because it resolves `docstudio` from `node_modules`.
- The server listens on 127.0.0.1 only and has no authentication on `/api/pdf`. Put it behind your own authentication before exposing it.
