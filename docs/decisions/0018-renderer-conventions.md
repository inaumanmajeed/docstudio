# 0018: Renderer conventions

Status: accepted

## Context

The renderer turns the RDT into HTML and CSS for three targets. Its input comes from compile but may be stored or edited, and every string in it ends up in markup. It must be safe by construction, deterministic and shared by the designer preview and the PDF service.

## Decision

- The renderer is a pure function from an RDT and options to strings. It uses no DOM, Node or Playwright API and keeps no state between calls.
- Input that is not a version 1 tree is `INVALID_RDT`; unknown node kinds and malformed values inside a valid tree are skipped with diagnostics, never rendered.
- All text and attribute values are escaped; control characters are removed; newlines become `<br>`. There is no raw HTML path.
- Styles are never inline. Each distinct set of declarations becomes one class in a single `<style>` element, in first-use order, so output is deterministic and small.
- Only whitelisted properties are serialized, and each value is re-validated: colors are hex or letters only, font families are names from a restricted character set and are quoted, lengths and sizes are finite and bounded, enums are matched exactly. `url()`, `expression`, `@import` and free-form strings cannot be produced. The one `url()` the renderer emits is a `data:` URI for a registered font or image, built from validated bytes.
- Units: font size and letter spacing in points; every other length in millimetres; sizes and grid tracks may be percent, `auto` or `fr` strings.
- Padding and margin are logical. The four values are block start, inline end, block end and inline start, so a right-to-left page mirrors them. Page margins are physical (top, right, bottom, left) because `@page` is physical.
- Bound values are isolated with `<bdi>` (ADR 0004).
- Targets share one renderer; they differ only in page furniture (ADR 0003).

## Consequences

- Hostile content cannot reach markup or CSS even if the RDT was not produced by compile.
- Output is byte-identical for identical input.
- Hosts that want other units must convert before compile.
