# 0021: Canvas strategy

Status: accepted

## Context

The canvas must show exactly what the shared renderer produces and must let the user select, hover, drop and manipulate nodes. The repository forbids raw HTML insertion into the host document.

## Decision

- The canvas compiles the last valid template with the host's sample data and renders it with `render` for the chosen target. The HTML string is handed unchanged to a sandboxed `iframe` through `srcdoc`.
- The frame has `sandbox="allow-same-origin"` without `allow-scripts`, so no script can run, and a restrictive `csp` attribute. The host reads geometry and attaches pointer listeners to the frame document; the frame document never executes code.
- Selection, hover, drop indicators, guides and handles are drawn in an overlay layer in the host document, positioned from `getBoundingClientRect` of elements carrying `data-ds-id`. Zoom scales a wrapper that contains the frame and the overlay, so geometry stays in unscaled units.
- Rendered ids map back to template nodes deterministically: strip a repeater suffix from the first `#`, then match the id, or the longest `:` separated prefix that names a template node (a component instance). The mapping is tested against the four reference documents.
- Re-render is debounced off the interaction path and replaces `srcdoc` only when the HTML differs.

## Consequences

One rendering path serves preview, print and PDF. The overlay cannot show per-keystroke document changes while dragging, so move and resize preview with overlay boxes and commit once on release. Composite internals select their component instance.
