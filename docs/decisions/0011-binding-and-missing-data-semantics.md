# 0011: Binding classification and missing-data policies

Status: accepted

## Context

Templates bind to arbitrary JSON that hosts do not control. A missing or odd value must produce predictable output and useful diagnostics, and the four policies (`blank`, `placeholder`, `warn`, `error`) must mean the same thing everywhere.

## Decision

- A binding is classified before any policy acts: `present`, `empty`, `missing`, `null` or `wrongType`. Classification is separate for text and for collections (`docs/reference/binding.md`).
- `missing` and `null` are treated alike by the policies. APIs commonly return null for absent values, and a document should not show the word null.
- An empty string is a value: it is shown as empty text with no diagnostic under every policy.
- An empty array is a valid empty collection, not a missing one. Showing an empty state is the table's or repeater's job, so the binder never reports it.
- A wrong-type value (an object or array where text is expected, a scalar where a collection is expected) always produces `WRONG_TYPE`, regardless of policy, because it signals a template or data mistake rather than an absence. It is an error only under the `error` policy.
- `blank` and `placeholder` are silent for absent data; `warn` and `error` report `MISSING_DATA` as a warning or an error, and `error` marks the binding failed so compile can decide whether to proceed.
- A path `fallback` replaces only `undefined`, so `0`, `false`, `""` and `null` are never replaced by accident.
- The default placeholder is a hyphen. It is a binder option, not template data. A per-binding policy override in the template was not added to schema v1; the policy can be overridden per call and a schema extension remains possible later.
- Row-iteration scopes come from a cursor that reuses one scope object. Callers use the scope immediately and do not retain it. Independent scopes are available through `enterItem`.
- Tracing is opt-in. When off, no entry is built and nothing extra is evaluated.
- Data is bounded by `checkJsonData`. It is a separate check from template validation, and the template-node limit does not apply to it.

## Consequences

- Hosts see one consistent behaviour for missing data across text, segments and collection sources.
- Hosts that want strictness use `error` and can fail a document on any `failed` binding; hosts that want leniency use `blank` or `placeholder` and still see wrong-type problems.
- The reused cursor scope is a sharp edge, documented and covered by a test that shows the same object is returned.
- Because `null` and `undefined` are treated alike, a template that needs to distinguish them must do so with an expression (`exists`, `isEmpty`).
