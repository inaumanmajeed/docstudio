# 0027: Formatting descriptors

Status: accepted for Phase 4.

## Context

Formatters are bare functions in a registry. The `format` function takes a name and positional options. Authors need a form, not positional arguments.

## Decision

- The designer owns descriptors for the five built-in formatters (name, label, value kind, ordered options with kinds, bounds and defaults). A host may pass descriptors for custom formatters through a prop.
- A formatter without a descriptor remains usable as a raw `format` call in the expression editor; it is never hidden.
- The format control writes a `format` call whose options follow the descriptor order, and omits trailing options that equal their defaults only when they are not required.
- Preview runs the real formatter registry with the host locale, never the browser locale, so what the preview shows is what the renderer produces.
- Options are validated by kind and bounds in the control and by the core parser on commit; an invalid option is refused with a message.

## Consequences

- No core change is needed.
- Output for Arabic and Urdu locales depends on the runtime ICU data (docs/reference/registry.md); previews assert behaviour, not exact strings across runtimes.
