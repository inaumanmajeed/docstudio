# Layers panel

The Layers panel is the lower part of the left panel. It is an accordion that is closed by default. Open it once and it stays open while you work. It shows the document as a tree and is the most reliable way to select, reorder and find elements.

## Regions

The tree has three regions in this order: **Header**, **Body** and **Footer**. The Body always exists. A header or footer appears with content after you add something to it. Each region is an accordion. Body starts open, Header and Footer start closed. The region labels are buttons:

- Click a label to open the region and make it the target of the next toolbox click. The label is highlighted until you select an element or click it again, which also closes the region.
- Drag a tool or an existing layer onto a label to put it in that region.

## Rows

Each row shows a drag grip, a type icon, a name (`Type (id)` or the name you gave) and indicators.

| Indicator          | Meaning                                                                                        |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| Eye button         | Hides the element in the canvas only. The template is not changed and the element still prints |
| Red number         | Count of problems on that element or inside it                                                 |
| Small eye-off mark | The element is hidden by its condition for the current sample data                             |

Children are indented slightly under their container so the tree stays compact. A repeater shows an **Empty state** region and a reusable component shows one region per slot.

## Selecting

Click a row to select the element. Shift-click, Ctrl-click or Cmd-click adds or removes a row from the selection. The canvas outlines it, the rulers highlight its extent and the inspector shows its settings. Press Enter or Space on a focused row to select it. Shift-click on the canvas adds or removes elements from the selection.

## Reordering and moving

| Action                      | How                                                                    |
| --------------------------- | ---------------------------------------------------------------------- |
| Reorder or move             | Drag a row. A line or a highlighted container shows where it will land |
| Into a container            | Drop on the middle of a container row                                  |
| Move up or down             | Alt with Up or Down on a focused row                                   |
| Into the previous container | Alt with Right                                                         |
| Out of the container        | Alt with Left                                                          |

Moving between Header, Body and Footer works by dropping on the region label. Every move is one undo step. A move that would make the template invalid is refused and announced.

## Fixed regions and flow

Children of a fixed region keep their frame when you reorder them: order only controls stacking when frames overlap and the optional `z` value. In flow containers the order is the visual order. See [Fixed layout, flow layout and regions](article:ui-layout-modes).

## Limits

- Rows are not renamed in the panel. Set the **name** in the inspector.
- Hide is not stored and is not shared with other people.
- Lock is not available in the panel. Locks come from configuration, see [Configuration](article:ref-configuration).
