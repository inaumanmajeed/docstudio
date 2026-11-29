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

### 5. Header and footer fell back to a serif font

Without registered fonts the body used a sans family while the PDF header and footer used a serif family, because Chromium resolves the generic `sans-serif` differently in header and footer templates. Fixed: the emitted stack is now the style family, `Arial`, `Helvetica`, then `sans-serif`. Regression test: `tests/pdf/fallback-fonts.test.ts`. Registering the fonts a template needs is still recommended and is documented in the fonts guide.

## Reviewed and accepted for the first release

### 6. Template authoring has no typed entry point

Not a defect. `createEditor` and `compile` accept `unknown` and report problems as diagnostics. A `defineTemplate` helper would add public API surface that the owner has not requested. Accepted as a limitation.

### 7. `$index` is zero based

Documented behavior. Numbering from 1 uses `add` with `$index` and 1. The repeater guide now says so. Accepted.

### 8. Page numbers in the print target are not styleable per element

Browsers draw them in `@page` margin boxes, which cannot take per element styles. Documented in the page number guide. Accepted.

## Worked without friction

- `createEditor` plus `editor.getState().document` is a clean and complete way to read the template. `editor.subscribe` works with `useSyncExternalStore`.
- `onSampleDataChange` and the `sampleData` prop stay in sync without remounting the designer.
- `replaceDocument` gives an undoable reset.
- Installing the tarball with npm pulled only the declared peers; no install scripts run.
- Compile diagnostics were empty for all three samples, including missing data.
