# An element cannot be resized

## Symptom

There are no resize handles, or the handles do nothing.

## Likely causes

- The element is not inside a fixed region. Only direct children of a fixed region have frames.
- The document is read only.
- Several elements are selected.
- You are dragging inside a locked setting.

## Diagnose

1. Select the element and look at the tag at the top of the inspector: **Fixed** or **Flow**.
2. Check that exactly one element is selected.

## Solution

- For a flow element use **width** and **height** in the **Layout** group.
- To get handles, move the element into a fixed region (drag its row onto the region in Layers).
- Select a single element.

## Limitation

Flow elements are sized by their container and have no handles by design.
