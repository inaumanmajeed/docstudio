# 0005: Build the designer; use dnd-kit core for insert and reorder

Status: accepted

## Context

Gate G8 compared pdfme and Puck against the approved architecture. Evidence: `docs/validation/g8-designer-build-vs-adopt.md`.

## Decision

- Build the designer in `src/designer` on the shared renderer.
- Use `@dnd-kit/core` 6.x (MIT) for toolbox, layer tree and flow reordering drags. Reassess `@dnd-kit/react` (0.x) at the start of Phase 3.
- Implement fixed-region move, resize, rotate, snapping and guides with custom pointer handling. The maintained-library option was checked: react-moveable, react-selecto and `@scena/react-guides` have not been published since 2023.
- Borrow concepts only: an absolute frame model for fixed-region children (`x, y, w, h, rotate, z`) and component metadata for the registry.

## Consequences

Adopting pdfme would introduce a second PDF renderer and heavy UI dependencies; adopting Puck would bind document semantics to React components and provide no paper, pagination or page regions. Building the designer keeps the package light, keeps React optional, and keeps one renderer. The Phase 3 estimate stays as planned; the fixed-region editor is the largest piece.
