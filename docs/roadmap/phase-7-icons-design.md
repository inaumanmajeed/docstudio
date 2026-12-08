# Phase 7 design: the icon node

Status: proposal, ready to build once the owner answers the decisions at the end. Nothing in this document is implemented. Revised 2026-12-08 to satisfy ADR 0052's condition ("renderer splitting... reconsidered before the icon implementation") and to bring the scope and budget figures in line with ADR 0060 and the capabilities actually shipped since this document was first drafted.

Covers capability 8 of the approved order.

## Renderer splitting reconsideration (ADR 0052's condition for this capability)

ADR 0052: "Renderer splitting (loading the table, QR, barcode or icon renderers on demand) is reconsidered before the icon implementation, using the costs reported by then." This is that reconsideration.

**What is already known, not reopened here.** `phase-7-renderer-splitting-investigation.md` and its outcome document already did the real work: `render/nodes.ts` statically imports `qr.ts` (6,981 bytes minified), `table.ts` (4,366) and `barcode.ts` (3,797) and calls them directly from a `switch`, so every consumer of `render` pays for all three regardless of which node kinds a given document uses, about 15,144 bytes, a third of the render entry. The targeted split that was tried (moving pure, no-HTML arithmetic out of `render/regions.ts` into `core`) saved about 500 bytes against an estimate of about 1,900, because most of a module's weight was never in the part that could move; this project's own lesson from that document is not to plan a budget decision around an estimate written before the code exists.

**What a real fix would need, and why it is out of scope here.** `render()` is a synchronous function; nothing in its switch statement is behind a dynamic `import()`, and adding one there would make tree-shaking pointless (the statement is reachable at runtime regardless of which document is rendered, so a bundler cannot remove it) unless `render()` itself becomes `async`. That is a breaking change to the one function most consumers call, needs its own ADR, a major version bump, and touches `renderDocument`, the designer canvas and the PDF service, none of which this capability's scope describes. The non-breaking alternative, splitting `qr`/`barcode`/`table` into their own sub-exports with a runtime registration API so a consumer only pays for the renderers they import and register, is equally a new public surface needing its own ADR (`packaging.md`: "Add a new entry point only through an ADR"), and was explicitly left unapproved by the outcome document ("task 1... remain unstarted and unapproved").

**Conclusion.** Building either of those now, inside this capability, would be the kind of scope expansion `phase-discipline.md` asks not to do without evidence of an actual need. The evidence available is the opposite: every capability from 5 through 7 fit inside the ADR 0060 pool without it, and the icon node itself, scoped as this document proposes (registry only, no curated set, no designer UI in v1), is comparable in shape to `checkbox` (capability 7 part B), which cost about 620 bytes minified render and 1,304 designer for a new node type with its own render case and registry-like lookup pattern (the font registry). Recommendation: **do not build renderer splitting now.** Proceed with the icon node as scoped below, measure its real cost against the ADR 0060 pool exactly as every other capability has, and revisit splitting only if a future capability's measured cost cannot be absorbed, the same stop condition ADR 0060 itself already states.

## Goal

A domain neutral `icon` node that draws a small vector symbol (a check mark, an arrow, a phone, a warning sign) in every target (screen, print, PDF) without network access, fonts or images. It serves invoices, labels, certificates, reports and any other document.

## Scope for this slice (narrowed from the original draft)

The original draft of this document proposed a toolbox tool and an inspector picker from the start. Every other phase 7 capability (page regions, `fieldList`, `checkbox`) shipped JSON-only in v1 instead, and for a good, now-measurable reason: this draft's own estimate for the picker alone was 1.5 to 2 KB gzip, and current designer gzip headroom is 2,194 bytes (after capability 7). Spending nearly all of it on a picker UI, on top of the registry and render mechanism itself, is not something to do by default. This revision narrows the slice to the registry, schema, compile and render case only, JSON-only authored, matching the `fieldList`/`checkbox` precedent; a toolbox tool and inspector picker are a later decision, made once this slice's real cost is measured and remaining headroom is known.

## Requirements

1. Inline SVG output, so print and PDF stay vector and the PDF text layer is unaffected.
2. Colour and size from the template (`color`, `size` in millimetres, `strokeWidth`), with named style and token support like every other node.
3. Right to left: directional icons (arrows, chevrons) mirror when the page or section direction is `rtl`, unless the template turns that off.
4. Accessible: an optional `alt` becomes the accessible name; with no `alt` the icon is decorative and hidden from assistive technology.
5. Untrusted input: icon data is limited to a closed set of SVG elements and numeric attributes. No scripts, no external references, no styles, no `use`. This validator does not exist yet (see Gate I1 below) and is part of this slice's work, not already covered by the gate.
6. Host extensible: a host registers its own icons. No curated set ships in this slice (see Decisions).

## Data model (schema 1.1.0, additive)

```json
{
  "id": "tick",
  "type": "icon",
  "name": "check",
  "size": 5,
  "color": "#15803d",
  "strokeWidth": 2,
  "alt": "Paid",
  "mirror": "auto"
}
```

| Property      | Type                                               | Notes                                                                   |
| ------------- | -------------------------------------------------- | ----------------------------------------------------------------------- |
| `name`        | string, required                                   | The identifier pattern used elsewhere (`^[A-Za-z][A-Za-z0-9_-]{0,63}$`) |
| `size`        | number, millimetres, default 5                     |                                                                         |
| `color`       | colour or token, default the inherited text colour |                                                                         |
| `strokeWidth` | number in icon units, default 2                    |                                                                         |
| `alt`         | string                                             | Accessible name; omitted means decorative                               |
| `mirror`      | `auto` (default) or `never`                        | `auto` mirrors a directional icon when the page direction is `rtl`      |

An unknown `name` renders nothing and reports a diagnostic at `<node>/name`, the same as a missing image asset. Compile carries the node through to the resolved tree unchanged (`name`, resolved `color`, numeric properties); the renderer resolves the name against the registry and draws it, the same division of work `image.src` and the font registry already have between compile (template-shape concerns) and render (asset-resolution concerns).

## Icon registry

```ts
interface IconElement {
  readonly tag: 'path' | 'circle' | 'ellipse' | 'rect' | 'line' | 'polyline' | 'polygon';
  readonly attrs: Readonly<Record<string, string | number>>;
}
interface IconNodeData {
  readonly viewBox?: string;
  readonly elements: readonly IconElement[];
  readonly directional?: boolean;
  readonly mode?: 'stroke' | 'fill';
}
interface IconRegistry {
  register(name: string, icon: IconNodeData): Diagnostic | undefined;
  get(name: string): IconNodeData | undefined;
  names(): readonly string[];
}
```

- `createIconRegistry()` mirrors `createFontRegistry()` (`src/render/fonts.ts`): validation on registration, a closed element set, numeric attributes and path data checked by a strict grammar (reject anything outside `M L H V C S Q T A Z` commands and numbers, matching the "no scripts, no `href`, no `style`" requirement), size limits on path data length and element count. Gate I1 proved the rendering side (vector output, mirroring, colour); this validator is new work, not already covered.
- The registry is passed as `icons` to `render`, `renderDocument` and the PDF service, exactly like `fonts`. The designer is not wired to it in this slice, since there is no inspector picker yet to need it.
- The element format matches Lucide's shape closely enough that a host can adapt Lucide icons with a small mapping function; it is not a byte-for-byte passthrough of Lucide's own `[tag, attrs][]` tuples, so hosts are not required to depend on Lucide specifically.

## No curated set in this slice

The earlier draft proposed a `docstudio/icons` subpath shipping about 100 Lucide icons (about 20 KB minified, 7 KB gzip). This needs its own ADR (a new entry point, `packaging.md`) and is not needed for the registry mechanism to work: a host can register its own icons, including ones adapted from Lucide, Tabler or any other permissively licensed set, without the package bundling any of them. Deferred, not rejected; revisit if a workload needs it.

## Gate I1

PASSED in `validation/phase-7/i1-icons`: inline SVG icons print as vector in the PDF, keep colour and stroke width, mirror correctly in right to left with `scaleX(-1)`, and leave the surrounding text and page count unchanged. The hostile registration validator (reject a script element, `href`, `style`, oversized path data) is this slice's own work, not covered by that gate.

## Test matrix

| Area          | Cases                                                                                                                                                                                           |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Registry      | Accept a valid icon; reject each hostile case (script-shaped tag, `href`/`style` attribute, oversized path data, unknown tag), property-based on path data grammar                              |
| Schema        | Valid node shapes, `mirror` enum, 1.0.0 documents reject the unknown node type                                                                                                                  |
| Compile       | Node passes through with resolved `color`; unknown `name` is not a compile-time error (registry is a render-time concern, like asset resolution)                                                |
| Render        | Vector SVG output on all three targets; `mirror: auto` flips only when `directional` and page direction is `rtl`; `mirror: never` never flips; unknown name renders nothing with a diagnostic   |
| Demonstration | At least two unrelated document types (phase-7-plan.md's own rule): a non-medical case (an invoice status icon or a certificate seal) alongside an EMR reference (an abnormal-result indicator) |
| Regression    | The four reference documents (no icons) are unaffected and their pinned HTML hashes stay identical                                                                                              |

## Documentation

Reference sections (schema, render, registry), a user guide **Icon** (JSON-only authoring, matching the `fieldList`/`checkbox`/`watermark` guides' framing), a `ui-components.md` entry, and a developer example registering one icon and using it in a template.

## Decisions for the owner

1. Defer renderer splitting (lazy-loading `qr`/`barcode`/`table`, or the icon renderer itself) per the reconsideration above: proceed without it, revisit only if a future measured cost cannot be absorbed.
2. Registry only, no curated icon set in this slice (unchanged from the original default proposal; the curated-set question itself is deferred, not answered now).
3. JSON-only authoring in v1: no toolbox tool, no inspector picker, matching `fieldList`/`checkbox`/`watermark`. A picker is a later decision once this slice's measured designer cost and remaining headroom are known.
4. Approve the node schema (`name`, `size`, `color`, `strokeWidth`, `alt`, `mirror`) and the registry shape above.
5. Implement and measure in the usual order (schema+compile+registry, then render, each its own commit, measuring the real `pnpm run package:check` delta against the ADR 0060 pool before the next step).
