# Packages and public exports

DocStudio is a single npm package with subpath exports. Each export maps to a folder under `src/` and is compiled to unbundled ESM with type declarations.

| Specifier                | Contains                                                                                                   | Runs in             |
| ------------------------ | ---------------------------------------------------------------------------------------------------------- | ------------------- |
| `docstudio`              | Core and render together                                                                                   | Any environment     |
| `docstudio/core`         | Schema, validation, migration, configuration, expressions, binding, registry, composite expansion, compile | Any environment     |
| `docstudio/render`       | Resolved tree to HTML and CSS, QR and barcode drawing, font and style helpers                              | Any environment     |
| `docstudio/designer`     | The React designer, the headless editor and editing helpers                                                | Browsers with React |
| `docstudio/pdf`          | The browser-safe PDF client and the request contract                                                       | Any environment     |
| `docstudio/server`       | The PDF service, storage adapters and the host HTTP handler                                                | Node only           |
| `docstudio/package.json` | The package manifest                                                                                       | Any                 |

No other path can be imported. Deep imports into `dist` are not allowed by the `exports` map.

## Export counts

The API reference lists every export: [core](article:api-core), [render](article:api-render), [designer](article:api-designer), [pdf](article:api-pdf) and [server](article:api-server).

## What is not in the package

- The example host and this documentation center are examples in the repository, not parts of the package.
- Fonts, Chromium and Playwright are not bundled.
- There is no CSS file to import: the designer ships its styles inside the component.

## Versioning

The package has one version. The template schema has its own version (currently 1.0.0) and the resolved tree has a contract version (currently 1). See [Migration and compatibility](article:adv-compat).
