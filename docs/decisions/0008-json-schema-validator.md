# 0008: JSON Schema validator for the core

Status: accepted

## Context

`src/core` must validate template documents against the template JSON Schema and, optionally, validate data or bindings against a host-supplied JSON Schema. The core runs in Node, browsers and workers, forbids `eval` and `new Function` in DocStudio code, and the first host is expected to run under a strict Content Security Policy. The published package has no runtime dependencies, so any validator is the first. Evidence: `docs/validation/validator-evaluation.md` and `validation/artifacts/validator-evaluation/results.json`.

## Decision

Use `@cfworker/json-schema` as the single JSON Schema validator, pinned to an exact version, added as the package's only runtime dependency when Phase 1 begins implementation.

Reasons:

- It is the only candidate that satisfies every hard requirement at once: no runtime code generation (CSP-safe and consistent with the no-`new Function` rule), no transitive dependencies, 6.3 KB gzip, works unchanged in Node, browsers and workers, 2020-12 support, and the highest pass rate in the suite run (98.4%).
- It is MIT licensed and actively published (4.1.6 on 2026-11-04).
- Ajv and schemasafe are far faster but generate code with the `Function` constructor at runtime, which needs `unsafe-eval`. Ajv is also 40 KB gzip with four dependencies. Hyperjump is CSP-safe but larger, has seven dependencies, an asynchronous API and Node imports that complicate browser use.

The validator is used behind a small port, `SchemaValidator`, with one default implementation. A host that prefers speed and permits code generation can inject an Ajv-based implementation; DocStudio does not ship it.

## Schema authoring rules

Performance of interpreting validators depends on schema shape (see the evaluation). The template schema therefore:

- discriminates node types with `if`/`then` branches keyed on `type`, never with `oneOf` over recursive `$ref` branches, and closes unknown types with an explicit rejection;
- uses only keywords from an approved list: `type`, `properties`, `required`, `additionalProperties`, `items`, `prefixItems`, `enum`, `const`, `pattern`, `minimum`, `maximum`, `minLength`, `maxLength`, `minItems`, `maxItems`, `allOf`, `anyOf`, `if`, `then`, `else`, `not`, `$ref` to local `$defs`, and `$defs`;
- avoids `$dynamicRef`, `$anchor`, `unevaluatedProperties`, `unevaluatedItems`, `$id`-based references and remote references.

A test enforces the keyword list. Resource limits (template size, node count, depth) apply before validation.

## Consequences

- Validation is slower than a compiled validator: about 10 to 20 ms for a few hundred nodes and about 460 ms for 9,300 nodes in the evaluation. The designer debounces live validation. CI carries a performance budget test so a regression to the pathological pattern is caught.
- Trade-off left open on purpose: if live validation of a 500-node template exceeds 100 ms at the 95th percentile in the designer, the `SchemaValidator` port allows swapping in a compiled validator, or precompiling the template schema at build time with Ajv standalone, without changing the core API.
- The library has a small maintainer team. Mitigations: exact version pin, the port, a conformance test suite for the keywords we use, and the option to vendor it (MIT, no dependencies).
- Host-supplied schemas can contain slow regular expressions or deep structures. They are validated under the same input limits, and schema-assisted features degrade to structural path listing without running validation when a schema exceeds limits.
- The packaging policy allowlist and the package check change in the same commit that adds the dependency.
