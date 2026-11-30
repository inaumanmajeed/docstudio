# 0045 renderDocument lives in the root entry

## Status

Approved by the owner on 2026-11-30, with `renderDocument` exposed from the root entry.

## Context

`renderDocument(template, data, options)` compiles a template with data and renders it. It needs `compile` from `core` and `render` from `render`. Placed in `docstudio/render` it raised the render entry from 35,363 to 133,967 bytes minified in the package check, because that check keeps every export of an entry, and it would have required raising the render budget from 40,960 bytes. The owner had not approved a render budget raise. The root entry already contains both modules, so the helper adds about 500 bytes there.

## Decision

Export `renderDocument` and its option and result types from the root entry only, implemented in `src/document.ts`. Keep `docstudio/render` free of the compile pipeline. The package check bundles `import { render } from 'docstudio/render'` and fails if the validator or the compile pipeline appears. The generated API reference gets a `root` module that lists only the root's own exports. The designer does not use the helper (it may not import the root entry); it builds its document output in `canvas-html.ts`, the one file that calls `render`.

## Consequences

The root entry exposes core, render and `renderDocument`. `CLAUDE.md` and `.claude/rules/packaging.md` say so. If the owner prefers the helper in `docstudio/render`, the render budget must be raised in a separate decision.
