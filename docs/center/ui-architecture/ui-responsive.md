# Responsive layout and panels

The designer adapts to the space it has. The canvas is always the priority.

## Breakpoints

| Window width      | Layout                                                                                                               |
| ----------------- | -------------------------------------------------------------------------------------------------------------------- |
| 1440 px and above | Both panels open. Left panel 264 px, right panel 340 px                                                              |
| 1100 to 1439 px   | Both panels open. 240 px and 300 px                                                                                  |
| 901 to 1099 px    | Compact. The left panel starts closed and the right panel is 280 px. Open the left panel with the Tools panel button |
| 900 px and below  | The panels become drawers that slide over the canvas                                                                 |

The canvas never gets narrower than 360 px: when space is short the right panel shrinks first and then the left one, down to their minimum widths of 240 px and 200 px.

## Drawers

![The toolbox as a drawer on a 390 pixel wide screen](asset:ui-narrow.png)

Below 900 px the **Tools panel** and **Properties panel** buttons open a drawer with a dim backdrop. Only one drawer is open at a time. A drawer closes when you:

- tap the backdrop,
- press Escape,
- insert a component by tapping it in the toolbox (so you see the result).

When the window is resized across the 900 px boundary the panels close or open to match the new layout.

## Resizing panels

Drag the thin separator between a panel and the canvas. The separator is also keyboard operable: focus it and press Left or Right (Shift for larger steps), Home for the minimum and End for the maximum. Pressing Escape during a drag restores the previous width. The maximum width is limited so the canvas keeps its 360 px. Panel widths are not saved between sessions.

## Left panel scrolling

The toolbox and the layers have their own scroll areas, so scrolling one does not move the other. The right panel scrolls independently of both and of the canvas.

## Toolbar on narrow windows

Below 900 px the view buttons show icons only and the saved indicator becomes a dot. Below 700 px the toolbar scrolls sideways instead of wrapping, so every control stays reachable.

## Touch

On devices with a coarse pointer, buttons and rows get larger tap targets and the resize handles are larger. Dragging from the toolbox works with touch, and tapping a tool inserts it.

## Inspector rows

When the right panel is narrower than about 290 px, property labels move above their inputs so inputs keep a usable width.

## Limits

The designer has not been tested with browser zoom above 200% or with system font scaling above 150%.
