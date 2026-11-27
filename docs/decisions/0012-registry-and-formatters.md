# 0012: Registry contracts and formatter registry

Status: accepted

## Context

Components and formatters must be extensible by hosts without core knowing about any domain, without global state, and without letting template-supplied names reach inherited members. Core must stay free of DOM, React and Node APIs, and the renderer and editor facets belong to later phases.

## Decision

- A registry is a value created per call (`createRegistry`), backed by a `Map`. There is no module-level registry.
- A definition has a core facet only (`type`, `category`, `childSlots`, optional `schema` and `resolve`). Render and editor facets are separate contracts in `render` and `designer`.
- `childSlots` lets generic code walk any tree, including custom containers, without a switch over node types.
- Names are validated by one pattern and a deny list; duplicates are refused with a diagnostic and the first registration wins.
- Built-in formatters use `Intl` (part of the language, available in Node, browsers and workers) rather than a dependency. Dates are UTC by default and accept ISO 8601 only. Invalid input returns `undefined`.
- Formatter caches are bounded.
- `component` nodes are not registry definitions; M9 resolves them against component stores.

## Consequences

- Hosts register components and formatters per render with no cross-render leakage.
- Arabic and Urdu output follows the runtime's ICU data and can vary slightly across runtimes. Documented, and custom formatters are the escape hatch.
- Adding a node type requires a built-in definition, enforced by a test.
