# Renderer (Phase 2)

Public from `docstudio/render`: `render`, `isRdt`, `escapeHtml`, `escapeText`, `styleCss`, `createStyleSheet` and the types `RenderOptions`, `RenderResult`, `RenderTarget`. Decisions: ADR 0003, 0004 and 0018.

`render(rdt, { target, title?, lang? })` returns `{ html, diagnostics }`. It is pure and synchronous, uses no DOM or Node API, and is byte-deterministic. `rdt` may be any value; anything that is not a version 1 resolved document tree gives `INVALID_RDT` and an empty document.

## Safety

All text and attribute values are escaped and stripped of control characters; newlines become `<br>`. Styles are emitted as deduplicated classes in one `<style>` element, never inline. Only whitelisted properties are serialized and each value is revalidated: colors are hex or letters only, font families are quoted names from a restricted character set, lengths are finite and bounded, enums match exactly. Rejected values are dropped and reported. There is no raw HTML path.

## Units

Font size and letter spacing are points. All other lengths are millimetres. Sizes and grid tracks may also be `auto`, percent or `fr` strings. Padding and margin are logical: block start, inline end, block end, inline start. Page margins are physical.
