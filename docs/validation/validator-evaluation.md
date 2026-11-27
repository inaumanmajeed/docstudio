# JSON Schema validator evaluation

Purpose: choose the validator that `src/core` uses to check template documents against the template JSON Schema, and optionally to check data against a host-supplied schema. Raw results: `validation/artifacts/validator-evaluation/results.json`. Measured 2026-11-27 on macOS 15 (x64), Node 24.20.

## Requirements

- JSON Schema 2020-12 support.
- Runs unchanged in Node, browsers and workers (core has no DOM and no Node-only imports).
- No runtime code generation: DocStudio's rules forbid `eval` and `new Function`, and the first host is expected to run under a strict Content Security Policy.
- Small, with few or no transitive dependencies (the published package currently has none).
- Fast enough for live validation in the designer.
- Permissive license; actively maintained.

## Candidates

| Library                | Version | License | Dependencies | Last publish | Notes                                                                                |
| ---------------------- | ------- | ------- | ------------ | ------------ | ------------------------------------------------------------------------------------ |
| Ajv                    | 8.20.0  | MIT     | 4            | 2026-04-24   | Most widely used; compiles schemas to JavaScript                                     |
| @cfworker/json-schema  | 4.1.6   | MIT     | 0            | 2026-11-04   | Interpreter; built for edge runtimes                                                 |
| @hyperjump/json-schema | 1.18.1  | MIT     | 7            | 2026-11-14   | Interpreter; asynchronous API; maintained by a JSON Schema specification contributor |
| @exodus/schemasafe     | 1.3.0   | MIT     | 0            | 2025-10-13   | Compiles schemas to JavaScript                                                       |
| jsonschema             | 1.5.0   | MIT     | 0            | 2025-01-07   | Excluded: documents support through draft-07 only                                    |

Repository activity (GitHub): Ajv last pushed 2026-09-06 (14.9k stars, 411 open issues); cfworker 2026-11-04 (707 stars, 10 open issues); Hyperjump 2026-11-25 (323 stars, 37 open issues); schemasafe 2026-05-08 (175 stars, 19 open issues).

## Standards compliance

Official JSON Schema Test Suite (commit e2a68a1), 2020-12 dialect, 340 test groups and 1,104 cases covering core validation keywords. Excluded: optional formats, `content`, legacy keywords, and cases that need remote references. Ajv ran with `strict: false` and format assertion off.

| Library                | Passed | Failed | Errored | Pass rate |
| ---------------------- | ------ | ------ | ------- | --------- |
| @cfworker/json-schema  | 1086   | 16     | 2       | 98.4%     |
| @hyperjump/json-schema | 1082   | 0      | 22      | 98.0%     |
| Ajv                    | 1048   | 30     | 26      | 94.9%     |
| @exodus/schemasafe     | 1010   | 10     | 84      | 91.5%     |

Caveats: this is my own harness, not each project's official report. Hyperjump's 22 errors come from how the harness registers boolean root schemas, not from validation failures. The weak spots are concentrated in `$dynamicRef`, `unevaluatedItems`, `unevaluatedProperties` and `$id` handling, which the template schema will not use.

## Bundle size

esbuild, minified, browser target, ESM.

| Library                                | Minified | Gzip    |
| -------------------------------------- | -------- | ------- |
| @cfworker/json-schema                  | 22.1 KB  | 6.3 KB  |
| @exodus/schemasafe                     | 55.5 KB  | 19.5 KB |
| @hyperjump/json-schema (draft 2020-12) | 61.9 KB  | 17.4 KB |
| Ajv (2020 build)                       | 131.6 KB | 39.7 KB |

Hyperjump imports `node:fs` and `node:url`; it only bundles for browsers with those externalized.

## Security

| Library                | Runtime code generation                               | Consequence                                                                                                                                                                                                                                       |
| ---------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ajv                    | Yes: `new Function` in `compile/index.js`             | Needs `unsafe-eval` under a strict CSP; conflicts with DocStudio's no-`new Function` rule in spirit. Ajv's standalone mode precompiles known schemas at build time and avoids it, but host-supplied schemas would still need runtime compilation. |
| @exodus/schemasafe     | Yes: `Function` constructor in `generate-function.js` | Same consequence                                                                                                                                                                                                                                  |
| @cfworker/json-schema  | None found                                            | CSP-safe                                                                                                                                                                                                                                          |
| @hyperjump/json-schema | None found                                            | CSP-safe                                                                                                                                                                                                                                          |

All four use JavaScript regular expressions for `pattern`, so hostile patterns in host-supplied schemas can cause slow matching in any of them. Template and data validation is bounded by input limits regardless of library.

## Performance

A recursive, template-shaped 2020-12 schema with 10 node types, validated against a generated template of 1,555 nodes ("medium") and 9,331 nodes ("large"). Times are medians per validation.

Variant A: node types discriminated with `oneOf` over `$ref` branches.

| Library                | Compile | 1,555 nodes | 9,331 nodes         |
| ---------------------- | ------- | ----------- | ------------------- |
| Ajv                    | 79 ms   | 3.7 ms      | 20.8 ms             |
| @exodus/schemasafe     | 52 ms   | 2.2 ms      | 9.2 ms              |
| @hyperjump/json-schema | 1 ms    | 4,662 ms    | 111,424 ms          |
| @cfworker/json-schema  | 2 ms    | 37,824 ms   | aborted after 120 s |

Variant B: the same schema authored with `allOf` of `if`/`then` branches, so only the matching branch recurses.

| Library                | Compile | 1,555 nodes | 9,331 nodes | Heap growth |
| ---------------------- | ------- | ----------- | ----------- | ----------- |
| Ajv                    | 69 ms   | 0.78 ms     | 3.3 ms      | none        |
| @exodus/schemasafe     | 32 ms   | 0.75 ms     | 3.4 ms      | none        |
| @hyperjump/json-schema | 1.4 ms  | 19 ms       | 136 ms      | 39 MB       |
| @cfworker/json-schema  | 1.9 ms  | 77 ms       | 459 ms      | 79 MB       |

Findings:

- The interpreters keep evaluating the failing branches of a `oneOf`, including their recursive children, so work multiplies at each level. The compiled validators fail fast and are unaffected. The schema authoring pattern matters more than the library for interpreters.
- With `if`/`then` discrimination the interpreters are practical: a typical template of a few hundred nodes validates in roughly 10 to 20 ms with cfworker. They remain 25 to 130 times slower than compiled validators.
- Variant B accepts an unknown `type` unless an explicit `else` rejects it. The real schema must close that gap.

## Weighing

| Criterion                              | Ajv                     | cfworker                      | Hyperjump                            | schemasafe |
| -------------------------------------- | ----------------------- | ----------------------------- | ------------------------------------ | ---------- |
| No runtime code generation             | no                      | yes                           | yes                                  | no         |
| Browser, worker, Node without shims    | yes                     | yes                           | needs externals                      | yes        |
| Gzip size                              | 39.7 KB                 | 6.3 KB                        | 17.4 KB                              | 19.5 KB    |
| Transitive dependencies                | 4                       | 0                             | 7                                    | 0          |
| 2020-12 suite pass rate (this harness) | 94.9%                   | 98.4%                         | 98.0%                                | 91.5%      |
| Speed on a template-shaped schema      | best                    | slow, usable with `if`/`then` | slow, usable with `if`/`then`, async | best       |
| Maintenance signal                     | mature, slower releases | active, small team            | very active, single main maintainer  | slower     |

The decision is recorded in ADR 0008.
