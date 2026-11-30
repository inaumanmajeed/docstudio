# 0043 The designer may import the pdf module

## Status

Approved by the owner on 2026-11-30.

## Context

The designer gains optional built-in View, Print and Submit actions. The action group is off unless the host passes `actions`, `onSubmit`, `onView` or `onPrint`. Print must use only the browser: no server endpoint, no Playwright and no Chromium. It needs a small helper that creates a hidden sandboxed frame, prints it and removes it afterwards, and the project contract puts browser helpers in `docstudio/pdf`, which is browser-safe and imports only `core`. The designer imported only `core` and `render`, so it could not reuse the helper without duplicating it.

## Decision

Allow `designer` to import `pdf` through its `index`, and use only `printHtml`. The `pdf` module stays browser-safe: no Playwright, no Node built-ins, no React, and no import of `designer` or `render`. The direction table in the project contract, `.claude/rules/architecture.md` and `scripts/policy/boundary-rules.ts` change together, with a policy test for both directions. No new entry point is added.

## Consequences

The designer entry bundles the print helper (about 1 KB minified). `pdf` never imports `designer`, so there is no cycle. Server PDF generation stays in `docstudio/server` and is not part of the default actions, so the default frontend experience has no backend coupling.
