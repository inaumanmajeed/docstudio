# 0023: Designer dependencies and packaging

Status: accepted

## Context

The package has one approved runtime dependency. React is an optional peer. The designer needs drag and drop and a way to style its own chrome.

## Decision

- `@dnd-kit/core` is an optional peer dependency (`>=6.3.1 <7`) next to React and React DOM, and a pinned dev dependency for tests. The headless editor and the pure modules import neither React nor dnd-kit, so they work without either installed.
- The designer chrome is styled by one CSS string rendered in a `style` element, using logical properties so it mirrors in right to left. There is no CSS framework, component kit or icon font.
- Test tooling is `react`, `react-dom`, the React type packages and `jsdom`, all dev only and all MIT.
- The designer entry has its own size budget recorded in `scripts/size-budget.json`. The root entry still contains only core and render.

## Consequences

Hosts that use the designer install React and `@dnd-kit/core`; hosts that only render do not. The runtime dependency list is unchanged.
