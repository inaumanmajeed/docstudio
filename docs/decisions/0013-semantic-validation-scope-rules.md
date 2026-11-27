# 0013: Semantic validation, scope rules and severities

Status: accepted

## Context

JSON Schema validates shape, not meaning. Duplicate ids, dangling component references, expressions that cannot run, repeater-only paths used at the top level and frames outside fixed regions all pass the schema but break compile or render.

## Decision

- Semantic validation is a separate pass over a typed template and runs only after structural validation succeeds, so it can rely on the types and never has to defend against malformed shapes.
- `validateTemplate` is the combined entry point. Validity means no error-severity diagnostic; warnings are informational.
- Scope use is checked statically from nesting depth, using the same path model as the evaluator. A reference that can never resolve is an error. A value that merely might be missing at run time is not checked; that is the binder's job.
- Things that the application configuration or component store can legitimately supply are warnings, not errors: a `styleRef` not defined in the template, an unknown literal formatter name when a registry is given.
- A `component` ref must match an import in the same template, because imports pin versions.
- `FRAME_OUTSIDE_FIXED` is an error and a missing frame inside `fixed` is a warning, keeping the flow-first layout rule that absolute positioning exists only inside fixed regions.
- Traversal is iterative so tree depth cannot exhaust the call stack; the structural limits already bound depth and size.
- Expression parse diagnostics are forwarded unchanged so there is one source of truth for expression errors.

## Consequences

- Authors get all problems with exact pointers in one pass.
- Components validated with `allowProps: true` get `$props`; everything else rejects it.
- A template can be valid and still reference a style, component version or formatter the host does not provide; compile (M10) reports those when it has the host's registries.
