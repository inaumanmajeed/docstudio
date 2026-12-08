# Icon

## What it is

An icon shows a small vector symbol (a check mark, an arrow, a warning sign) drawn as inline SVG, so it stays sharp in print and PDF and never depends on a font having the right glyph.

## Author it

An icon is authored in the JSON tab for now; there is no toolbox tool or inspector panel yet. Add a node with `"type": "icon"`, naming an icon the host has registered:

```json
{ "id": "paid", "type": "icon", "name": "check", "color": "#15803d", "size": 6 }
```

It shows in Layers as a single layer named **Icon**.

## Configure

| Setting       | Meaning                                                                                             |
| ------------- | --------------------------------------------------------------------------------------------------- |
| `name`        | Required. The icon's name in the host's icon registry                                               |
| `size`        | Millimetres. Default 5                                                                              |
| `color`       | Colour or token. Default the inherited text colour                                                  |
| `strokeWidth` | Default 2                                                                                           |
| `alt`         | Accessible name. With none, the icon is decorative                                                  |
| `mirror`      | `auto` (default) mirrors a directional icon when the page direction is `rtl`; `never` never mirrors |

## Where icons come from

The package ships no icons. A host registers each icon it wants to use, by name, with a small set of SVG shapes (paths, circles, rectangles and the like); see the icon registry reference for the exact shape. A name the host has not registered renders nothing and is reported in Problems.

## How it appears

Output is the same in Screen, Print and PDF: one inline SVG, sized by `size`, coloured by `color`, using the registered icon's shapes.

## Limits

- No curated icon set ships with the package; a host supplies every icon it uses.
- No toolbox tool, inspector panel or Layers picker yet: author and edit an icon in the JSON tab.
- Mirroring only applies to an icon the host marked directional at registration; most icons (a check mark, a warning sign) are not directional and never mirror.

## Example workflow

Register an icon named `check` on the host, add an icon node in the JSON tab with `"name": "check"`, and check the preview shows the symbol.
