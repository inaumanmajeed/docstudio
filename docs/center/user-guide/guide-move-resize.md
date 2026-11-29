# Select, move and resize

## Select

- Click an element on the canvas, or click its row in the Layers panel.
- Click empty page area to clear the selection.
- Shift-click to add or remove elements from the selection.

## Move an element in a fixed region

:::steps

1. Select the element. Eight handles and a rotate circle appear.
2. Drag the element, or press the arrow keys. An arrow key moves 0.5 mm and Shift with an arrow moves 5 mm.
3. Watch the rulers: the blue band follows the element.
4. Release. The move is one undo step.
   :::

## Resize

Drag a handle. The opposite side stays fixed. Corner handles change width and height together. The smallest size is 1 mm. Barcodes, QR codes and images resize with the frame.

## Rotate

Drag the circle above the frame. Angles snap to 15 degrees. Hold Shift for 1 degree steps.

## Exact values

For exact placement, type values in the **Layout** group of the inspector: **x**, **y**, **w**, **h**, **rotate** and **z**. Values are in millimetres. Positions round to 0.1 mm.

## Move an element in a flow container

Elements in a stack, row, grid or the body have no coordinates. Drag the label above the element, or drag its row in Layers, to a new position. Dropping on a container moves the element inside it. Use the **width** and **height** fields in **Layout** to size it.

## Cancel

Press Escape during a drag to cancel it. Press Ctrl or Cmd with Z to undo a finished move.

## Common mistakes

- Expecting handles on a flow element: handles exist only inside fixed regions. See [Fixed versus flow](article:guide-fixed-vs-flow).
- Dragging an element far outside its region: a frame can extend at most 5 mm beyond it.
