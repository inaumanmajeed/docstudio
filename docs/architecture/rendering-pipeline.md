# Rendering pipeline

## Targets

The HTML renderer takes an RDT and a target:

- `screen`: designer canvas and host previews.
- `print`: browser print fallback. Repeated header and footer through fixed positioning.
- `pdf`: Chromium PDF. Header and footer as self-contained templates, page numbers through Chromium's page number classes.

## Pagination

Pagination is Chromium's. The renderer emits `@page` size and margins, `thead` as a repeating table header group, `break-inside` and `break-before/after` from node settings, and `orphans` and `widows` defaults. Phase 0 gate G1 verifies the behaviour; Paged.js is the pre-evaluated fallback if the gate fails.

## PDF service

The `server` module drives Playwright with one long-lived Chromium, a new context per job, a concurrency limit, a bounded queue, per-job timeouts and periodic recycling. The render page uses a restrictive Content Security Policy and request interception. Fonts are bundled and declared with `@font-face`; no system fonts are used. The service writes no files and does not log document content.

## Right to left

Direction is carried on page, section and node. The renderer uses logical CSS properties (`margin-inline-start`, `text-align: start`). Arabic and Urdu fonts are bundled. Gate G2 validates shaping, ordering and embedding.

## Parity

The designer preview and PDF use the same renderer, CSS and fonts. Parity is checked by rasterizing both and comparing with a documented tolerance (gate G4).
