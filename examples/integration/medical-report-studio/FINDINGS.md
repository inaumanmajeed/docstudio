# Integration findings

Found while building Medical Report Studio against the packed `docstudio` package. Status is the state in this branch.

## Fixed in DocStudio

### 1. Styles of the header and footer corrupted the body in screen and print output

The `screen` and `print` targets rendered the body, header and footer with three separate style sheets that all generated `ds-c0`, `ds-c1` and so on, then joined them in one `<style>` element. The first definition of a class won for every element that used it, so a report with a styled running header or footer showed a footer overlapping the page top, a logo shape repeated in the footer and unstyled running text.

Fix: the three regions share one style sheet in `render` (`src/render/render.ts`). Regression test: `src/render/render.test.ts`, "shared class names across body, header and footer".

### 2. PDF header and footer templates shared class names

Chromium evaluates the header and footer templates in one style scope. Both used `ds-c0` onward, so header text received the footer's flex row style and the footer rule collapsed to a short line.

Fix: header classes use the `ds-h` prefix and footer classes the `ds-f` prefix. Regression test in the same file.

### 3. `pageNumber` ignored text alignment

It rendered as an inline `span`, so `textAlign` and `width` had no effect. It is now a block element. Regression test in the same file.

### 4. `createPdfClient` required an adapter around `fetch`

`window.fetch` does not type check against `FetchLike` (the `signal` property is `unknown`), so every browser consumer had to write an adapter. The `fetch` option is now optional and defaults to the global `fetch`. Tests: `src/pdf/pdf.test.ts`. The documentation reference is updated.

## Open friction

### 5. No default font in the PDF service

Without `fonts` the service falls back to browser defaults and the header and footer can differ from the body. The host must install a font package, read the files and register them (about 25 lines in `server/index.ts`). Proposal: document a copy and paste recipe in the PDF guide and add a diagnostic when a family used by the template is not registered. Not implemented because it is a product decision about bundling fonts.

### 6. Template authoring has no typed entry point

`createEditor` and `compile` accept `unknown`, which keeps the API small, but a template written in TypeScript gets no compile time help. `validateTemplate` reports problems at run time. A `defineTemplate(template: Template): Template` helper would give editor completion at no cost. Not added, because the root export surface is frozen by ADR.

### 7. `$index` is zero based

A numbered medication list needs `add($index, 1)`. This is documented behavior, but it is a common surprise. Consider a `$number` scope variable.

### 8. Page numbers in the print target are not styleable per element

Print output draws page numbers in `@page` margin boxes, so alignment and font settings of the node are not applied there. The `pdf` and `screen` targets honor them.

## Worked without friction

- `createEditor` plus `editor.getState().document` is a clean and complete way to read the template. `editor.subscribe` works with `useSyncExternalStore`.
- `onSampleDataChange` and the `sampleData` prop stay in sync without remounting the designer.
- `replaceDocument` gives an undoable reset.
- Installing the tarball with npm pulled only the declared peers; no install scripts run.
- Compile diagnostics were empty for all three samples, including missing data.
