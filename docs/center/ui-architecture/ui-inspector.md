# Inspector

The Inspector is the first tab of the right panel. It edits the page when nothing is selected and the selected element otherwise.

## Page settings (nothing selected)

Two accordion groups appear:

- **Page**: size, orientation, margins, direction, mode, background, locale, missingData, theme, name and description. See [Page size, orientation, margins and direction](article:ui-page-model).
- **Page regions**: the height of the header and of the footer, shown once they exist.

## Element settings (one element selected)

![The inspector for a selected text element](asset:ui-inspector.png)

The top of the panel shows the element type, its id and a tag, **Fixed** for an element inside a fixed region or **Flow** otherwise. Below it are four actions:

| Action        | Effect                                                                |
| ------------- | --------------------------------------------------------------------- |
| Duplicate     | Copies the element with a new id, right after it                      |
| Delete        | Removes the element                                                   |
| Wrap in stack | Puts the element inside a new stack. Not available for fixed elements |
| Unwrap        | Replaces a container by its children. Only for containers             |

The settings are grouped in accordions. Click a group header to collapse or expand it. The open or closed state is remembered while you select other elements.

| Group      | Contents                                                                                                                                                                                     |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Content    | Only for text, table, repeater and reusable component instances: the text segments, the table designer, the repeater source and empty state, or the component props and slots                |
| Properties | The element **name** and the settings specific to its type, for example the barcode format. See [Toolbox component reference](article:ui-components)                                         |
| Layout     | Width and height, and for fixed elements the frame: x, y, w, h, rotate and z                                                                                                                 |
| Style      | Font size, weight, style and family, color, background, text align, line height, letter spacing, padding, margin, border, opacity, direction, white space, overflow wrap and text decoration |
| Logic      | **Condition** (show the element only when an expression is true) and **Conditional styles** (style rules that apply when an expression is true)                                              |

## Editing a value

Type a value and leave the field (or press Enter). The value is checked before it is applied:

- numbers must be within their allowed range,
- choices must be from the list,
- colors must be valid hex colors, plain color names or token references,
- a required value cannot be empty.

An invalid value is refused with a message under the field and the template does not change. Typing in one field is grouped into a single undo step.

## Binding and expressions

Fields that take data (text segments, QR and barcode values, repeater and table sources, conditions and cell contents) use the **expression editor**: choose a fixed value, a data path (with suggestions from the schema at that point) or a function call, add a fallback and see a live preview with the value, its type and the binding state. See [Expressions](article:guide-expressions).

## Locked fields

If the host locks a configuration value, the field is read only and shows "Locked by configuration".

## Narrow panels

When the panel is narrow, labels sit above their inputs. Drop-down lists stay inside the panel.

## Limits

- Editing several selected elements at once is not available.
- Style values cannot contain arbitrary CSS. Only the properties above are accepted, which keeps documents safe.
