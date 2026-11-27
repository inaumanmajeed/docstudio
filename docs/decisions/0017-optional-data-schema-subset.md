# 0017: Optional data schema as a JSON Schema subset

Status: accepted

## Context

Data is arbitrary JSON and needs no schema, which is a settled decision. Authors and the designer still benefit from knowing the shape: autocomplete, early detection of misspelled paths and wrong-type bindings. That help must never become a requirement or alter output.

## Decision

- The data schema is optional and advisory. It adds warnings only and cannot change the tree, hashes or `ok`.
- It is a small subset of JSON Schema (`type`, `properties`, `required`, `items`, `additionalProperties`) so hosts can reuse existing schemas and tools can emit it. Everything else is ignored, not rejected.
- Unknown or untyped parts are silent. A partial schema must not generate false alarms.
- Schemas can be inferred from samples. Inference samples the first 1,000 items of each array by default to bound cost, and the sampling limit is explicit.
- Checks follow the evaluator's scope model exactly so they agree with what compile resolves.
- Schema content is untrusted: own-property lookups, no code, bounded traversal.
- Components are not checked against the host's schema because their data scope is only known at the call site.

## Consequences

- The designer and CLI tools can offer binding autocomplete from a sample or schema without runtime dependencies.
- Hosts that want strictness can treat `UNKNOWN_BINDING` as a failure in their own pipeline.
- Inference is a sample, not a guarantee: a field absent from the sample is reported until the sample is widened.
