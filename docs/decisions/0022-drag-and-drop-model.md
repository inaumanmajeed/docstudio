# 0022: Drag and drop model

Status: accepted

## Context

ADR 0005 chose `@dnd-kit/core` for insert and reorder and custom pointer handling for fixed regions. Elements inside the canvas frame are not host DOM, so they cannot be dnd-kit droppables.

## Decision

- `@dnd-kit/core` 6.3.1 is kept. `@dnd-kit/react` (0.x) was reassessed at the start of Phase 3 and stays out until it has a stable release.
- Toolbox items and layer rows are draggables. The canvas is one droppable. On the canvas the drop target is resolved by a pure function from measured geometry and the pointer position: the deepest flow container under the pointer that is not the dragged node or its descendant, then an insertion index from the children's positions, with right to left rows detected from their layout. Fixed containers return the pointer position relative to the container.
- Layer rows are droppables resolved by the pointer's position within the row: before, inside (containers only) or after.
- Every drop is one command and one undo step. A refused command is announced and changes nothing.
- Keyboard operation does not rely on a dnd-kit sensor over the frame. The same commands are reachable from the keyboard: insert from the toolbox with Enter, and move with Alt plus arrow keys on the selected layer, with announcements in a polite live region.
- Fixed-region move, resize and rotate use pointer events with pointer capture and pure frame math in millimetres: snapping to container edges, centres and sibling frames within 1.5 mm, guides, 0.1 mm precision, arrow-key nudging, and a clamp that allows a small overshoot. A whole gesture is one command.

## Consequences

Drop logic is unit-testable without a browser. Keyboard users get commands instead of a drag emulation. Fixed handles use physical coordinates, as frames do (ADR 0004).
