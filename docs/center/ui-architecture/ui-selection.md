# Selection, resize handles and dragging

## Selecting

Click an element on the canvas to select it. Click empty page area to clear the selection. Shift-click adds or removes an element from the selection. You can also select a layer in the Layers panel.

With several elements selected the inspector shows the shared settings, see [Inspector](article:ui-inspector#several-elements-selected). Delete, Backspace and Duplicate (Ctrl or Cmd D) act on the whole selection when it makes sense: delete works on several elements and duplicate on one.

## Two kinds of positioning

How you move an element depends on where it lives. The inspector shows a tag, **Fixed** or **Flow**, to tell you.

| Kind  | Where                            | How it is positioned                                           | Editing handles                                          |
| ----- | -------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------- |
| Fixed | A direct child of a fixed region | By a frame: x, y, width, height, rotation and z in millimetres | Eight resize handles, a rotate handle and a move area    |
| Flow  | Everywhere else                  | By the layout of its container                                 | A small label above the element that you drag to move it |

## Frame editing (fixed elements)

- **Move**: drag the element, or select it and press the arrow keys. An arrow moves 0.5 mm, Shift with an arrow moves 5 mm. Held keys group into one undo step.
- **Resize**: drag a corner or edge handle. The opposite side stays fixed. The minimum size is 1 mm.
- **Rotate**: drag the circle above the frame. Angles snap to 15 degrees, hold Shift for 1 degree.
- **Precision**: positions round to 0.1 mm.
- **Limits**: a frame may extend at most 5 mm outside its region.
- **Exact values**: type x, y, w, h, rotate and z in the **Layout** group of the inspector.

A whole drag, resize or rotate is one undo step. Press Escape during a drag to cancel it. Releasing the pointer commits the final position. A pointer cancel (for example a touch interruption) discards the change.

:::note
Barcodes, QR codes and images fill their frame. Resizing the frame resizes the symbol.
:::

## Moving flow elements

Drag the small label above a selected flow element, or drag its row in the Layers panel. A blue line shows the insertion point. Dropping inside a container moves the element into it.

## Feedback while dragging

The rulers highlight the moving extent, red guides appear when edges or centers align, and the pointer position is shown on both rulers. See [Smart guides and snapping](article:ui-guides).

## Limits

- Several selected elements cannot be moved together on the canvas.
- Elements cannot be dragged out of a fixed region onto the page body by their frame. Use the Layers panel to move them.
