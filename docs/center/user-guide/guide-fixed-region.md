# Fixed region

## What it is

A fixed region is a box with a set size. Elements inside it sit at exact positions.

## When to use it

Certificates, labels, forms, stamps and any design where position matters. See [Fixed versus flow](article:guide-fixed-vs-flow).

## Insert

Click **Fixed region** in the toolbox. Select it and set **Region width** and **Region height** in **Layout** to 180 and 80 (millimetres).

## Put things in it

Select the region, then click tools in the toolbox: the elements are inserted inside it with a default frame. Or drag a tool onto the region on the canvas: the element lands where you release.

## Position elements

- Drag an element to move it. Red guides line it up with the other elements and with the region edges and center.
- Drag handles to resize and the circle to rotate.
- Type exact **X**, **Y**, **W**, **H**, **Rotation** and **Layer order** in **Position and size**.

All values are millimetres from the top-left corner of the region, also on right-to-left pages.

## Overlap and order

Elements can overlap. The one later in the layer order is on top, and the **Layer order** number can change that: a higher z is in front.

## Limits

- The region does not grow with its content.
- A frame can extend at most 5 mm outside the region.
- Only direct children of the region have frames.
