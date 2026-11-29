# Rulers

Two rulers frame the canvas: a horizontal ruler above it and a vertical ruler on its left. They are always visible when the canvas is shown.

## Units and origin

- The unit is the millimetre. There is no unit switch.
- The zero point of both rulers is the top-left corner of the page. Positions to the left of or above the page are negative.
- The scale is exact: 100% zoom is 96/25.4 screen pixels per millimetre.
- The rulers use physical left and top, also in right-to-left documents, which matches how element frames are stored.

## Ticks and labels

Ticks come in three sizes: major (with a label), middle and minor. The step between labels is chosen from 1, 2, 5, 10, 20, 50, 100 and larger values so labels are at least about 64 pixels apart. Zooming in adds finer ticks and zooming out removes them, so the ruler never becomes crowded.

## What the rulers show

| Element             | Meaning                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------ |
| White band          | The extent of the page                                                                                 |
| Blue band           | The extent of the selected element or elements. While you drag or resize a frame the band follows it   |
| Red line and number | The pointer position. It follows the pointer over the canvas, also while you drag a tool onto the page |

The red marker is a precise way to read a position: hover over the page and read the millimetre value on both rulers.

## Scrolling and zoom

The rulers move with the workspace and rescale with the zoom. They are measured from the actual page position, so they stay aligned after resizing the window or toggling a panel.

## Limits

- Draggable ruler guides are not available.
- The rulers cannot be hidden.
- Units cannot be changed to inches or points.
