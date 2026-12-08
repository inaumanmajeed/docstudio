# 0064 Icon node

## Status

Accepted by the owner for phase 7 on 2026-12-08 as capability 8, under schema 1.1.0 (ADR 0050). This ADR also discharges ADR 0052's condition that renderer splitting be reconsidered before this capability. Full design: `docs/roadmap/phase-7-icons-design.md`.

## Decision

### Renderer splitting (ADR 0052's condition)

Deferred, not built. A real fix for `qr`/`barcode`/`table` always being bundled into `render` needs either an `async render()` API (a breaking change to the function most consumers call) or a new public sub-export and runtime registration surface (a new entry point, `packaging.md`); both need their own ADR and are out of this capability's scope. The icon node, scoped as below, is comparable in shape to `checkbox` (capability 7 part B), which fit the ADR 0060 pool without any such change. Revisit only if a future capability's measured cost cannot be absorbed by that pool.

### The icon node

1. A new node type, `icon` (19th `NODE_TYPES` entry): `name` (string, required, the common identifier pattern), `size` (millimetres, default 5), `color` (colour or token, default the inherited text colour), `strokeWidth` (number, default 2), `alt` (string), `mirror` (`auto` default, or `never`).
2. A new `IconRegistry` (`src/render/icons.ts`), mirroring `FontRegistry`: `register(name, icon)`, `get(name)`, `names()`. `IconNodeData` is `{ viewBox?, elements, directional?, mode? }`; each element is one of a closed SVG tag set (`path`, `circle`, `ellipse`, `rect`, `line`, `polyline`, `polygon`) with a closed, validated attribute set per tag (numeric attributes checked as finite numbers; `path`'s `d` and `polyline`/`polygon`'s `points` checked against a closed path-data grammar, not accepted as free text). Registration rejects anything outside that with `ICON_REJECTED`, the same severity and role `FONT_REJECTED` already has.
3. No curated icon set ships. A host registers its own icons, including ones adapted from any permissively licensed source; this is deferred as its own later decision (a new package entry point needs its own ADR regardless), not rejected.
4. `color` compiles exactly like `shape.fill`/`shape.stroke` (`colorOf`, the existing color resolver); every other property passes through to the RDT unchanged. The registry is a render-time concern, resolved against `name` only when rendering, the same division `image.src`/asset resolution already has between compile and render: an unknown `name` is not a compile-time error, it renders nothing and reports `ICON_NOT_FOUND` at render time, the same role `ASSET_NOT_FOUND` has for a missing image.
5. Rendering draws one closed-set, self-generated inline SVG (the same trust model `qr`/`barcode`/`checkbox` already use), honoring `mode` (`stroke` default, or `fill`), `color`, `strokeWidth` and `size`. `mirror: auto` applies `transform:scaleX(-1)` only when the registered icon is `directional` and the page direction is `rtl`; `mirror: never` never flips. An `alt` becomes the SVG's accessible name (`role="img" aria-label`); with no `alt` the icon is decorative (`aria-hidden="true"`).
6. JSON-only authoring in v1: no toolbox tool, no inspector picker. The registry is passed to `render`, `renderDocument` and the PDF service as `icons`, exactly like `fonts`; the designer is not wired to it in this slice.

## Consequences

- Schema 1.0.0 documents are unaffected; 1.1.0 documents without an `icon` node are unaffected and the four pinned reference documents stay byte-identical.
- Two new diagnostic codes: `ICON_REJECTED` (registration, mirrors `FONT_REJECTED`) and `ICON_NOT_FOUND` (an unregistered name at render time, mirrors `ASSET_NOT_FOUND`).
- No curated icon set, no toolbox tool, no inspector picker in this slice; each is its own later decision, made once this slice's real bundle cost and remaining ADR 0060 headroom are known.
- Renderer splitting for `qr`/`barcode`/`table`/`icon` remains unbuilt and unapproved, as it has been since ADR 0052, with the stop condition for revisiting it now stated precisely (a future capability's measured cost cannot be absorbed by the ADR 0060 pool) rather than left open-ended.
