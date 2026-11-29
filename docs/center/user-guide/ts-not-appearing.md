# An element does not appear

## Symptom

You inserted an element but cannot see it on the canvas.

## Likely causes

- The element is hidden with the eye button in Layers (this hides it in the canvas only).
- Its condition is false for the current sample data. Layers shows "hidden by condition".
- It has no content: an empty text, or a QR code or barcode with an empty or invalid value.
- It is in a fixed region and its frame is outside the region or has zero size.
- It is inside a repeater or table whose list is empty.
- It is white on a white background, or has opacity 0.

## Diagnose

1. Select its row in Layers: the canvas outlines it even when it is empty.
2. Check the **Logic** group for a condition and the **Layout** group for width, height and frame values.
3. Open the **Problems** tab and look for warnings about the element.

## Solution

- Click the eye button again to show a hidden element.
- Edit or remove the condition, or change the sample data so the condition is true.
- Give the element content and a size.
- Reset the frame: type x and y inside the region and a width and height above 1 mm.

## Limitation

Elements hidden by their condition are intentionally not drawn.
