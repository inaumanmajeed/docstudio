# Phase 7 design: the icon node

Status: proposal, ready to build once the owner answers the decisions at the end. Nothing in this document is implemented.

## Goal

A domain neutral `icon` node that draws a small vector symbol (a check mark, an arrow, a phone, a warning sign) in every target (screen, print, PDF) without network access, fonts or images. It serves invoices, labels, certificates, reports and any other document, and it is editable in the designer.

## Requirements

1. Inline SVG output, so print and PDF stay vector and the PDF text layer is unaffected.
2. Colour and size from the template (`color`, `size` in millimetres, `strokeWidth`), with named style and token support like every other node.
3. Right to left: directional icons (arrows, chevrons) mirror when the page or section direction is `rtl`, unless the template turns that off.
4. Accessible: an optional `alt` becomes the accessible name; with no `alt` the icon is decorative and hidden from assistive technology.
5. Untrusted input: icon data is limited to a closed set of SVG elements and numeric attributes. No scripts, no external references, no styles, no `use`.
6. Host extensible: a host registers its own icons; the package may also ship a small curated set.
7. No designer bundle growth beyond the picker and registry plumbing, because the designer entry has about 550 bytes of gzip headroom (ADR 0049).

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

- `name`: required, the identifier pattern used elsewhere (`^[A-Za-z][A-Za-z0-9_-]{0,63}$`).
- `size`: millimetres, default 5. `color`: colour or token, default the inherited text colour. `strokeWidth`: number in icon units, default 2. `alt`: text. `mirror`: `auto` (default), `never`.
- An unknown `name` renders nothing and reports a diagnostic at `<node>/name`, like a missing image.
- Compile carries the node through to the resolved tree unchanged; the renderer draws it.

## Icon registry

```ts
interface IconNodeData {
  readonly viewBox?: string;
  readonly nodes: readonly IconElement[];
  readonly directional?: boolean;
  readonly mode?: 'stroke' | 'fill';
}
interface IconRegistry {
  register(name: string, icon: IconNodeData): Diagnostic | undefined;
  get(name: string): IconNodeData | undefined;
  names(): readonly string[];
}
```

- `createIconRegistry()` mirrors `createFontRegistry()`: validation on registration, a closed element set (`path`, `circle`, `ellipse`, `rect`, `line`, `polyline`, `polygon`), numeric attributes and path data checked by a strict grammar, size limits.
- The registry is passed as `icons` to `render`, `renderDocument`, the PDF service and the designer, exactly like `fonts`.
- The element format is the one Lucide uses (`[tag, attributes][]`), so a host can pass Lucide icons directly from its own `lucide` dependency. The package then ships no icon data and carries no icon license.

## Optional curated set

A subpath `docstudio/icons` could export about 100 general purpose icons (ISC licensed, from Lucide) as individual named exports so unused ones are tree shaken. It is not imported by the designer or the renderer. Estimated size: about 200 bytes minified per icon, so 100 icons is about 20 KB minified and 7 KB gzip, paid only by hosts that import it. Adding a subpath needs an ADR and the license notice in the package.

## Designer

- A toolbox entry **Icon** in the Content group and an inspector section with a searchable drop down of the registered names (an author cannot guess a name), a size field, colour and stroke width.
- The picker shows each icon next to its name. With no registry supplied the toolbox entry is hidden.
- The designer budget impact (picker and plumbing) is estimated at 1.5 to 2 KB gzip and must be measured before merge. It needs its own budget decision.

## Gate I1

PASSED in `validation/phase-7/i1-icons`: inline SVG icons print as vector in the PDF, keep colour and stroke width, mirror correctly in right to left with `scaleX(-1)`, and leave the surrounding text and page count unchanged. The hostile registration checks below belong to the build.

## What the gate had to confirm

Print sample icons through Chromium and confirm: strokes stay vector and keep their width; a mirrored icon renders mirrored in `rtl`; colours print; the PDF text layer of the surrounding text is unchanged; a hostile registration (script element, `href`, `style`, huge path data) is rejected.

## Tests

Registration validation (accept and reject cases, property based on path data), render output for each target, `rtl` mirroring, diagnostics for unknown names, schema validation and migration of a 1.0.0 template to 1.1.0, designer insert and edit in the browser tests, a golden document with icons in two unrelated templates (an invoice and a certificate).

## Documentation

New reference sections (schema, render, registry), a user guide **Icon**, a toolbox entry in `ui-components.md`, a developer article on registering icons, and a worked example in `examples/docs/src`.

## Decisions for the owner

1. Ship a curated icon set in the package (`docstudio/icons`, about 7 KB gzip for 100 icons) or only the registry, with hosts supplying icons (for example from `lucide`)? The default proposal is registry first, curated set second.
2. Which icon source for the curated set: Lucide (ISC), Tabler (MIT), Phosphor (MIT) or Bootstrap Icons (MIT)? The default proposal is Lucide, because its element format becomes the registry format.
3. Designer budget for the picker: confirm a raise at the point the measured size is known.
4. Schema 1.1.0 as the first real migration: the same version carries the other additive changes of phase 7, so the bump is shared.
