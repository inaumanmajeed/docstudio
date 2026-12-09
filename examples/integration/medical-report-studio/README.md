# Medical Report Studio

A React app that consumes the `docstudio` package through its published API: `docstudio/designer`, `docstudio`, `docstudio/core`, `docstudio/pdf` and `docstudio/server`. Two tabs: **Designer** (the original demo) and **Feature preview** (a generic field-service template exercising the phase 7 document-fidelity capabilities).

## Dependency state

`package.json` currently points `docstudio` at a local tarball (`file:.verify/docstudio-local.tgz`), packed from the verified `phase/7-fidelity` branch. This is a pre-publish verification state, not the final one: the real npm package name `docstudio` is already published at `0.2.0` (predates phase 7), and the phase 7 work has not been published yet. Once it is, at whatever version the owner authorizes (`0.3.0` is the planned next version per `docs/roadmap/phase-7-plan.md`), replace the dependency:

```bash
npm install docstudio@^0.3.0
```

and delete `.verify/` and the `file:` tarball reference.

## Designer tab

```tsx
<Designer onSubmit={({ template, data }) => save(template, data)} />
```

- **View** opens a modal with the rendered document.
- **Print** opens the browser print dialog for the document only.
- **Submit** calls `onSubmit` with the template and the data. Here it logs them to the console.

## Feature preview tab

Renders a fixed, generic field-service inspection report through `renderDocument` (the root `docstudio` entry) with a host-supplied icon registry (`docstudio/render`'s `createIconRegistry`). Demonstrates, through real public APIs and real data:

- Template compile and validation (`docstudio/core`'s `compile`), with the diagnostics shown live.
- A `fieldList`, a `table` with `rules`, a bound `image.src`, a `checkbox`, a page `watermark`, `icon` nodes, styled text runs, and a `pageNumber` with a non-decimal `counterStyle` (`lowerRoman`) in the footer.
- A header that varies with the page-condition `show: 'first'` against the page-condition `show: 'all'` (`page.regions`).
- Two sample data payloads (buttons **Sample A** / **Sample B**) to show live re-render on data change.
- **Print / Save as PDF**, using `docstudio/pdf`'s `printHtml` against the real browser print pipeline; this is a genuine in-browser PDF path, no backend needed.

There is no server, API, Playwright or Chromium requirement for this tab or the Designer tab; both run entirely client side.

## Generate a PDF through the server path

`scripts/render-pdf.ts` is a Node-only script (not part of the Vite browser bundle) that uses the real `docstudio/server` Playwright-backed `PdfService` to render the same template and data to an actual PDF file on disk:

```bash
npm run pdf
```

Writes `out/sample-report.pdf` and prints its page count and byte size.

## Commands

```bash
npm install
npm run dev
npm run build
npm run pdf
```

## Known limitations of this demo

- The `equipment.photoUrl` image is an `https://placehold.co` URL; the screen preview reports a `no asset resolver was supplied` warning because this app wires no asset resolver, which is expected (the image still renders through the PDF server path, which fetches public `https` images directly).
- The sample template renders to one page, so only the `show: 'first'` header variant is visible; the `show: 'all'` variant, the footer's odd/even alternation and multi-page pagination are exercised by the package's own test suite, not re-demonstrated here.
