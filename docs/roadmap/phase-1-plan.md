# Phase 1 implementation plan: core engine

Branch: `phase/1-core`, advanced by fast-forward from the accepted `phase/0-validation`. Scope: `src/core` and its public entry points `docstudio/core` and the root `docstudio`. Estimated 4 weeks for 2 to 3 engineers. Nothing from this phase goes to `main` (ADR 0007).

## Objective

A pure, framework-independent engine that turns a template, configuration and arbitrary JSON data into a Resolved Document Tree (RDT), with validation, migrations, safe expressions, bindings, reusable-component expansion and clear diagnostics. No rendering, no designer, no PDF.

## In scope

| Area                              | Deliverable                                                                                                                                                                                                                                                                                 |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema v1                         | Hand-authored JSON Schema 2020-12 for templates, hand-written TypeScript types (discriminated unions), a conformance test between them, a keyword-list test (ADR 0008)                                                                                                                      |
| Validation                        | Structural validation through the `SchemaValidator` port (default: `@cfworker/json-schema`), then semantic validation: unique ids, known component types, component references, expression parsing, scope use, table column consistency, `frame` only inside fixed regions, limits          |
| Migrations                        | Version parsing, a migration chain registry, `migrate()` that never mutates its input and is idempotent; unsupported future majors rejected                                                                                                                                                 |
| Configuration                     | Cascade (engine defaults, application, template, section, node style, conditional style), tokens and themes, locks with diagnostics, config hash                                                                                                                                            |
| Expressions                       | The G6 design promoted into `src/core` with its tests, plus formatter registry integration                                                                                                                                                                                                  |
| Binding                           | Root, item, parent, index, rows and props scopes; missing-data policies (`blank`, `placeholder`, `warn`, `error`); fallbacks; text segments; optional trace                                                                                                                                 |
| Registry                          | Component definition contracts (schema and resolve facets), formatter registry, built-in definitions for text, image, divider, shape, stack, row, grid, fixed, section, table, repeater, pageNumber, qr, barcode                                                                            |
| Composites                        | Imports pinned as `id@version`, props and named slots, expansion, depth limit 8, cycle detection, dependency extraction, version lock records                                                                                                                                               |
| Compile                           | The pipeline `migrate, validate, resolve config, expand, bind and evaluate, RDT`; repeaters; tables with row expansion, column visibility and footer aggregates; conditional visibility and style; page configuration and header/footer subtrees; diagnostics; metadata with canonical hash |
| Schema-assisted checks (optional) | `inferDataSchema(sample)`, `listBindingPaths(schemaOrSample)`, `checkBindings(template, schema)`; never required for compile                                                                                                                                                                |
| Adapters (types only)             | `TemplateStore`, `ComponentStore`, `AssetResolver`, `SchemaValidator`, `Formatter`                                                                                                                                                                                                          |
| Packaging                         | Core entry bundle budget, validator added as the only runtime dependency with the policy allowlist, `package:check` extended                                                                                                                                                                |
| Documentation                     | Schema reference, expression reference, diagnostics catalog, migration guide, API reference in `docs/`                                                                                                                                                                                      |

## Out of scope (later phases)

HTML or PDF rendering (Phase 2), designer and inspector (Phase 3), binding and table editors (Phase 4), publish, rollback, dependents and change classification (Phase 5), text expression syntax, rich text, charts, merged cells, nested tables, image and font loading.

## Public API (core)

```
compile({ template, data, config?, registry?, components?, options? }) -> { tree, diagnostics, meta, trace? }
validate(template, { registry?, dataSchema? }) -> { diagnostics }
migrate(template) -> { template, applied, diagnostics }
resolveConfig(layers) -> { config, diagnostics }
parseExpression(input) / evaluateExpression(expr, scope, options)
createRegistry() / registerComponent(...) / registerFormatter(...)
extractDependencies(template) -> ComponentRef[]
inferDataSchema(sample) / listBindingPaths(source) / checkBindings(template, schema)
hashTemplate(value) -> string
```

All are synchronous, pure and never throw for any JSON input; failures are diagnostics `{ code, severity, message, path }`.

## Milestones and order

| Week | Milestone                                                                                                                                | Depends on                 |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| 1    | M1 types, diagnostics, limits, canonical JSON and SHA-256; M2 schema v1 and structural validation; M3 expression engine promoted from G6 | Phase 0 accepted, ADR 0008 |
| 2    | M4 configuration cascade; M5 binding scopes and missing-data policies; M6 registry contracts and built-ins; M7 semantic validation       | M1 to M3                   |
| 3    | M8 migrations; M9 composite expansion; M10 compile (flow, repeaters, tables, conditions); M11 metadata and trace                         | M4 to M7                   |
| 4    | M12 reference documents and golden tests; M13 schema-assisted checks; M14 packaging, budgets, documentation, hardening                   | all                        |

The two reference documents from the Phase 0 gates (a flow report with a long table, and a fixed-layout certificate) and an RTL variant are built as templates in week 3 and drive the golden tests.

## Milestone acceptance: M1 (foundations)

M1 delivers the shared foundations every later milestone depends on: JSON and diagnostic types, resource limits, JSON Pointer helpers, canonical JSON and SHA-256 hashing. It adds no runtime dependency. M2 does not begin until every item below passes and the results are reported (`phase-1-m1-report.md`).

| #   | Criterion                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A1  | Diagnostics: a `Diagnostic` type with code, severity, message and JSON Pointer path; a collector with a hard cap and a truncation marker; every code has a test                                                                                                                                                                                                                                                                |
| A2  | Limits: one `Limits` type and defaults for the whole phase; `normalizeLimits` validates overrides against ceilings, ignores invalid values with diagnostics, and returns frozen results                                                                                                                                                                                                                                        |
| A3  | Canonical JSON: deterministic and independent of key insertion order; strings and numbers serialized exactly as RFC 8785 requires for JSON values; rejects non-JSON values (undefined, NaN, Infinity, functions, symbols, bigint, class instances, holes); iterative, so 10,000 levels of nesting yield a limit diagnostic and no stack overflow; never throws for any input; never mutates input; single pass without cloning |
| A4  | SHA-256: matches the NIST vectors; identical results for any chunking; equals the platform implementation for random inputs including multi-byte text; lone surrogates encode as U+FFFD; incremental API; no platform crypto in the core                                                                                                                                                                                       |
| A5  | `hashValue`: equals SHA-256 of the canonical text; key-order independent; golden hashes recorded for fixed fixtures; streams canonical chunks into the hasher without building the full canonical string                                                                                                                                                                                                                       |
| A6  | Isolation: `src/core` typechecks with no DOM and no Node type definitions (`tsconfig.core.json`); boundary policy passes; runtime dependencies remain zero                                                                                                                                                                                                                                                                     |
| A7  | Performance: benchmarks for small, realistic and stress-sized templates; budget tests with recorded headroom; measurements reported                                                                                                                                                                                                                                                                                            |
| A8  | Governance: format, lint, both typechecks, tests, build, package check, policy, license and audit checks green locally and on Linux CI; no comments                                                                                                                                                                                                                                                                            |

## Milestone acceptance: M2 (template schema and structural validation)

M2 delivers template schema v1, its hand-written TypeScript types, and structural validation through the `SchemaValidator` port with `@cfworker/json-schema` as the default adapter (ADR 0008). Semantic validation (ids, references, expression parsing, scope use) is M7; expressions are M3. M3 does not begin until every item below passes and the results are reported (`phase-1-m2-report.md`).

| #   | Criterion                                                                                                                                                                                                                                                                                                                         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | The schema is JSON Schema 2020-12 data, uses only the approved keyword list (a test enforces it), avoids `oneOf` over recursive references, discriminates node types with `if`/`then` and rejects unknown types, and closes every object that is not an open map                                                                  |
| B2  | Hand-written discriminated-union types cover every node type. A typed random generator produces templates that the schema must accept, and a mutation suite (unknown property, wrong type, missing id, bad style value, unknown node type, non-array children, malformed expression) must be rejected at the correct JSON Pointer |
| B3  | A `SchemaValidator` port with a default cfworker adapter. The adapter does a fast accept pass and a detailed pass only on failure, maps errors to diagnostics, caps them, and can be replaced by an injected validator (tested)                                                                                                   |
| B4  | `validateTemplateStructure(input, options?)` never throws for any input, enforces JSON limits before validation, and returns diagnostics with JSON Pointer paths                                                                                                                                                                  |
| B5  | A hostile corpus (prototype keys, 10,000-level nesting, huge arrays and strings, wide objects, non-JSON values, cycles, unknown types, hostile style values such as `url()`, `expression()`, `javascript:` and injected declarations) yields diagnostics, each within one second, with no exception                               |
| B6  | Performance: structural validation of a 1,555 node template under 250 ms, a 9,331 node template under 2 s, near-linear scaling, benchmarks recorded                                                                                                                                                                               |
| B7  | `@cfworker/json-schema` is the only runtime dependency, pinned exactly, with the policy allowlist and package check updated; the core runs in Node and in Chromium with no backend (browser smoke test); license and audit checks pass                                                                                            |
| B8  | Reference documentation for the schema and the validation API; governance checks green locally and on Linux CI; no comments                                                                                                                                                                                                       |

## Milestone acceptance: M3 (expression engine)

M3 promotes the ADR 0006 design (proof of concept in `validation/g6-expressions`) into `src/core`, and makes it suitable for evaluating one expression against many rows. Formatter integration is in scope (the registry type and the `format` function); the built-in date, number, currency, percent and boolean formatters belong to M6. Binding scopes and missing-data policies are M5, but the expression `Scope` type and the path prefixes (`$root`, `$parent`, `$index`, `$count`, `$rows`, `$props`) are defined here. M4 does not begin until every item passes and the results are reported (`phase-1-m3-report.md`).

| #   | Criterion                                                                                                                                                                                                                                                                                 |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Parse: `parseExpression` validates untrusted input once (shape, closed function set, arity, depth, node count, string length, path syntax, prototype segments) and returns a compiled expression or diagnostics with JSON Pointer paths; it never throws                                  |
| C2  | Evaluate: every function implemented as specified in `docs/validation/g6-expression-ast.md`; evaluation is total, deterministic and side-effect free; failures yield `undefined` plus a diagnostic; a limit abort yields `undefined` for the whole result; input data is never mutated    |
| C3  | Security: no code evaluation, own-property lookups only, formatter registry lookups cannot reach inherited names, a throwing formatter becomes a diagnostic, work and diagnostics are bounded by limits                                                                                   |
| C4  | Regression: all 33 G6 tests are carried over, and a differential test compares the new engine with the G6 proof of concept on random expressions and data                                                                                                                                 |
| C5  | Reuse: one compiled expression and one evaluator can be reused across rows without leaking state, diagnostics or step counts between evaluations                                                                                                                                          |
| C6  | Performance: paths are pre-parsed at parse time, evaluators and scopes are reused, deep equality is iterative and allocation-free, `$rows` is not copied; benchmarks for per-row and aggregate expressions over 10,000 and 100,000 rows with budget tests; measured against the G6 engine |
| C7  | Isolation and packaging: `src/core` still typechecks with no DOM and no Node types; no new dependency; package check passes; bundle size recorded                                                                                                                                         |
| C8  | Reference documentation for the expression language and API; governance checks green locally and on Linux CI; no comments                                                                                                                                                                 |

## Milestone acceptance: M4 (configuration cascade)

M4 delivers the layered configuration model: engine defaults, application configuration, template configuration, section scope, node style and conditional style, with tokens, themes and locks. Binding policies (M5), the component registry (M6) and compile (M10) consume it. M5 does not begin until every item passes and the results are reported (`phase-1-m4-report.md`).

| #   | Criterion                                                                                                                                                                                                                                                                                                                                                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Cascade: precedence is engine defaults, application, theme, template, section, named style, node style, conditional styles in order, for page settings, locale, missing-data policy, tokens, base style and named styles; each tested property by property                                                                                                                                                |
| D2  | Locks: path patterns (a pattern locks every path it is a prefix of, with `*` matching one segment) are enforced at the template, section, named-style, node and conditional layers; an overriding value is ignored with a `LOCKED_PROPERTY` diagnostic at its JSON Pointer; the locked value is the application value, or the engine default when the application set none; invalid patterns are rejected |
| D3  | Tokens and themes: scoped token lookup, theme selection, `UNKNOWN_THEME`, `UNKNOWN_TOKEN` and `INVALID_STYLE_VALUE` diagnostics; a token value substituted into a style must pass the same pattern as a literal value, so no token can carry CSS injection; spacing is normalized to four values                                                                                                          |
| D4  | Application configuration is validated with the structural validator port and a closed schema built from the shared style definitions; never throws                                                                                                                                                                                                                                                       |
| D5  | Purity and determinism: inputs never mutated, results frozen, null-prototype maps so an own `__proto__` key is harmless, a reproducible hash of the effective configuration that changes when anything effective changes                                                                                                                                                                                  |
| D6  | Performance: a style resolver that caches per node object and per scope; benchmarks for 20,000 nodes with and without conditional styles; budget tests                                                                                                                                                                                                                                                    |
| D7  | Isolation and packaging: no DOM or Node types in the core, no new dependency, package check passes, bundle size recorded                                                                                                                                                                                                                                                                                  |
| D8  | Reference documentation and an ADR for the lock semantics; governance checks green locally and on Linux CI; no comments                                                                                                                                                                                                                                                                                   |

## Milestone acceptance: M5 (binding scopes and missing-data policies)

M5 adds the binding layer on top of the expression engine: scope helpers for items, parents, indexes, counts, rows and props; classification of what a binding found; the four missing-data policies; text segments; collection sources; and an optional trace. Arbitrary JSON is accepted with no schema. Schema-assisted checks are M13 and compile is M10. M6 does not begin until every item passes and the results are reported (`phase-1-m5-report.md`).

Classification of a bound value, which the policies act on:

| Found                   | Text binding                                | Collection binding                                              |
| ----------------------- | ------------------------------------------- | --------------------------------------------------------------- |
| `undefined`             | missing                                     | missing                                                         |
| `null`                  | null (treated like missing by the policies) | null (like missing)                                             |
| `""`                    | empty, shown as empty text, no diagnostic   | wrong type                                                      |
| `[]`                    | wrong type                                  | empty, valid, no diagnostic (an empty-state is the table's job) |
| string, number, boolean | present                                     | wrong type                                                      |
| non-empty array, object | wrong type                                  | array: present; object: wrong type                              |

| #   | Criterion                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1  | Scopes: helpers to enter an item, enter props, and iterate rows with a reusable cursor; nested repeaters three levels deep resolve `$parent` chains, `$index`, `$count`, `$rows` and `$props`; a cursor's scope is valid until the next step                                                                                                                                                                                                                                        |
| E2  | Classification: all five cases above for text and for collections, each tested, with the classification visible in the trace                                                                                                                                                                                                                                                                                                                                                        |
| E3  | Policies: `blank` renders empty with no diagnostic; `placeholder` renders the placeholder text with no diagnostic; `warn` renders empty with a `MISSING_DATA` warning; `error` renders empty with a `MISSING_DATA` error and marks the binding failed; a wrong-type value always produces `WRONG_TYPE` (a warning, an error under the `error` policy); the policy can be overridden per call and the placeholder text is configurable; diagnostics carry the binding's JSON Pointer |
| E4  | Fallbacks: a path fallback replaces only `undefined`, never `null`, `""` or `0`; fallbacks chain; the policy applies after the fallback; the trace records that the fallback was used                                                                                                                                                                                                                                                                                               |
| E5  | Text segments: compiled once, mixed literals and bindings concatenate, numbers and booleans display, arrays and objects are wrong type, one failed segment marks the result failed                                                                                                                                                                                                                                                                                                  |
| E6  | Trace: optional, with pointer, label, kind, value type, state and outcome per binding, capped by a new `maxTraceEntries` limit, with no allocation when off                                                                                                                                                                                                                                                                                                                         |
| E7  | Arbitrary data: no schema needed; `checkJsonData` bounds data (depth, nodes, strings, keys) with diagnostics and never throws; the template-node limit is not applied to data; data with hostile keys is harmless                                                                                                                                                                                                                                                                   |
| E8  | Performance and governance: benchmarks for 100,000 text bindings and collection sources with budget tests; isolation, packaging, docs, an ADR, green CI, no comments                                                                                                                                                                                                                                                                                                                |

## Milestone acceptance: M6 (registry contracts, built-in components, formatters)

M6 adds the registry: component definition contracts with separate facets, definitions for the 14 built-in node types, and a formatter registry with built-in date, number, currency, percent and boolean formatters. Registries are plain values created per call, with no global state. HTML renderer and editor facets belong to Phases 2 and 3 and are only reserved as optional contract slots. M7 does not begin until every item passes and the results are reported (`phase-1-m6-report.md`).

| #   | Criterion                                                                                                                                                                                                                                                                                                                                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | Contracts: `ComponentDefinition` with `type`, `category` (`leaf`, `container`, `data`), `childSlots` (where child nodes live) and an optional `resolve` facet; render and editor facets are not part of core; a definition is plain data plus functions and is frozen on registration                                                                            |
| F2  | Registry: `createRegistry()` returns an independent registry; `registerComponent` rejects duplicate types, invalid type names, and prototype-unsafe names with a diagnostic; lookup uses own properties only; `createDefaultRegistry()` holds the 14 built-ins and each built-in matches the template schema's node types exactly                                |
| F3  | Built-ins: every built-in node type has a definition whose `childSlots` agree with the schema (stack, row, grid, fixed, section and repeater `children`, repeater `empty`, component `slots` excluded) and whose category is correct; a test fails if the schema gains a node type without a definition                                                          |
| F4  | Formatters: `createFormatterRegistry({ locale })` with `date`, `number`, `currency`, `percent`, `boolean`; locale-aware via `Intl`, UTC by default, deterministic for fixed locale and input; English, Arabic and Urdu locales tested; invalid input yields `undefined`, never an exception; custom formatters registrable, duplicates rejected, names validated |
| F5  | Integration: a formatter registry plugs into the evaluator and binder; unknown formatters still yield `UNKNOWN_FORMATTER`; a hostile formatter name (`__proto__`, `constructor`) cannot reach inherited members                                                                                                                                                  |
| F6  | Performance and governance: benchmark and budget for 100,000 formatter calls; isolation, docs, ADR 0012, report, green CI, no comments                                                                                                                                                                                                                           |

## Acceptance criteria

1. **Pure and deterministic.** Compiling the same input 100 times yields byte-identical canonical RDT JSON. Inputs are never mutated (verified with deep-frozen inputs).
2. **Arbitrary JSON.** Compile succeeds on at least five structurally different datasets with no schema. Supplying a schema only adds diagnostics; it never changes the RDT.
3. **Never throws.** Property tests with arbitrary JSON as template and as data produce only diagnostics. Exceptions are reserved for programmer errors in API misuse and are listed.
4. **Reference documents.** The flow report (500 row table, repeater, computed totals, conditional section), the fixed certificate and an RTL variant (Arabic and Urdu strings with direction carried on nodes) compile to RDTs matching reviewed golden snapshots. The G6 invoice fixture reproduces its expected totals.
5. **Expressions.** Every function has tests; the 33 G6 tests are carried over; no `eval`, no `new Function`; limits enforced; a limit abort returns `undefined` for the whole result.
6. **Validation.** Every diagnostic code has a test. A malicious corpus (prototype keys in paths and ids, nesting of 10,000 levels, oversized arrays and strings, duplicate ids, unknown functions, unknown component types, hostile style values) yields diagnostics within time and memory limits, never an exception or a hang.
7. **Migrations.** A registered migration chain runs on read; the input is untouched; running twice changes nothing; a future major is rejected with a clear diagnostic. Each migration has a fixture.
8. **Configuration.** Cascade order, locks (override ignored with a diagnostic), tokens, themes and unknown token references are tested.
9. **Binding policies.** Each of the four missing-data policies is tested against missing, null, empty string, empty array and wrong-type values, with trace output.
10. **Composites.** Pins resolve to exact versions; props and slots work; depth over 8 and cycles are reported; a missing version is reported; dependency extraction is complete.
11. **Performance budgets (CI, with headroom for slower runners).** Structural validation of a 1,555 node template under 250 ms; compile of the 500 row report under 150 ms; a 5,000 row table under 1.5 s. A regression to the pathological `oneOf` pattern fails the budget test.
12. **Packaging.** `pnpm run package:check` passes: the core entry has no React, DOM or Node built-ins, stays within the recorded gzip budget, and runs in both Node and Chromium (browser smoke test, no backend). The only runtime dependency is `@cfworker/json-schema`, pinned exactly, with the allowlist updated.
13. **Governance.** `src/core` imports nothing outside itself; policy, lint, typecheck, tests, build, license and audit checks are green on Linux CI; no comments; ADRs written for any decision beyond ADR 0008 and 0009.

## Test strategy

| Kind                        | Content                                                                                                                    |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Unit                        | Every function and diagnostic code                                                                                         |
| Conformance                 | JSON Schema versus TypeScript types: generated valid templates accepted, mutated templates rejected; approved keyword list |
| Property-based (fast-check) | Never throws on arbitrary JSON; arithmetic finite; no prototype pollution; determinism; migration idempotence              |
| Golden                      | Template and data to RDT snapshots for the reference documents; updates need an explanation                                |
| Security corpus             | Hostile templates and data (see criterion 6)                                                                               |
| Performance budgets         | Validation and compile timings with memory growth checks                                                                   |
| Packaging                   | Consumer install, subpath resolution, types, bundle contents, browser smoke test                                           |

## Dependencies

- New runtime dependency: `@cfworker/json-schema`, exact pin, justified by ADR 0008. Added in the first commit that uses it, together with the policy allowlist change.
- No other new dependency is planned. If a task seems to need one (for example schema-to-type generation), it requires its own written justification first.
- Existing development tooling is unchanged.

## Risks

| Risk                                               | Mitigation                                                               |
| -------------------------------------------------- | ------------------------------------------------------------------------ |
| Interpreter validator is slow on recursive schemas | `if`/`then` authoring rule, keyword list, budget tests, swappable port   |
| Hand-written types and schema drift                | Conformance tests in CI                                                  |
| Table and repeater expansion cost on large data    | Limits on expansion; budget tests with 5,000 rows                        |
| Scope creep into rendering                         | Phase 2 starts only after Phase 1 acceptance; no HTML in `src/core`      |
| Float rounding in money                            | Decimal-safe `round`, documented; decimal type remains a later extension |

## Exit criteria

All acceptance criteria met with evidence in the Phase 1 report, CI green on `phase/1-core`, and explicit acceptance from the project owner. Phase 2 then advances from `phase/1-core` by fast-forward.
