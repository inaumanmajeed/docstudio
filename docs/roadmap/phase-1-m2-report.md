# Phase 1, M2 report: template schema and structural validation

Branch `phase/1-core`. Scope was M2 only: template schema v1, hand-written types, the `SchemaValidator` port with the cfworker adapter, and structural validation. M3 (expressions) has not been started. References: `docs/reference/template-schema.md`, ADR 0008 (with its M2 update).

## Result

Every M2 acceptance criterion passes locally and on Linux CI (run 46039706288: policy, lint, typecheck, test, build and security all passed, including the Chromium CSP test and the performance budgets on the runner).

| #   | Criterion                                                                                                                                      | Result       | Evidence                                                                                                                                                                                                                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| B1  | Schema rules: approved keywords only, no `oneOf` over recursive references, if/then discrimination with unknown types rejected, closed objects | Pass         | `template/schema.test.ts`: keyword allowlist, forbidden keyword scan, local-reference resolution, discrimination chain covers all 15 types exactly once, every node definition closed                                                                                                                  |
| B2  | Hand-written types; typed generator accepted; mutation suite rejected at the right pointer                                                     | Pass         | `template-conformance.test.ts`: 400 generated templates accepted, 200 runs of eight mutations (unknown property, unknown node type, missing id, wrong style value, hostile colour, non-array children, malformed expression, wrong frame) each rejected with a diagnostic at the expected JSON Pointer |
| B3  | Port, default adapter with fast and detailed passes, capped diagnostics, injectable validator                                                  | Pass         | `validation/structure.test.ts`: injected validator used, throwing validator becomes `VALIDATOR_FAILURE`, fast accept and detailed errors only on failure, `anyOf` noise reduced, cap enforced                                                                                                          |
| B4  | `validateTemplateStructure` never throws, limits before validation, pointer paths                                                              | Pass         | Same file plus the hostile corpus; non-JSON, getters and revoked proxies yield `INVALID_JSON_VALUE`                                                                                                                                                                                                    |
| B5  | Hostile corpus, each case rejected within one second                                                                                           | Pass         | `validation/hostile.test.ts`: prototype keys, 10,000-level nesting (arrays and objects), oversized arrays, strings and objects, 10,001 nodes, non-JSON values, cycles, unknown and confused node types, hostile style values, hostile asset references, pathological expressions                       |
| B6  | Performance: 1,555 nodes under 250 ms, 9,331 under 2 s, near-linear                                                                            | Pass         | Table below; `perf.test.ts` budgets and linearity test                                                                                                                                                                                                                                                 |
| B7  | One runtime dependency, exact pin, allowlist and package check updated; Node and Chromium with no backend; license and audit pass              | Pass         | `package.json` lists only `@cfworker/json-schema` 4.1.6; package check 18 of 18 including "installs only @cfworker"; `validation/core-browser.test.ts`; license check and audit pass                                                                                                                   |
| B8  | Reference docs, governance, CI, no comments                                                                                                    | Pass locally | `docs/reference/template-schema.md`; `pnpm run verify` all steps; policy                                                                                                                                                                                                                               |

## Benchmarks

Median milliseconds, macOS 15 x64, Node 24.20; templates from `template-generator.fixture.ts`; raw data in `validation/artifacts/benchmarks/core-m2-validation.json`; run with `pnpm run bench`.

| Template  | Nodes | KiB   | Valid | One error |
| --------- | ----- | ----- | ----- | --------- |
| small     | 259   | 40    | 9.1   |           |
| realistic | 1,555 | 243   | 53.5  | 44.9      |
| large     | 9,331 | 1,468 | 319.9 |           |

Budgets in CI: 100, 250 and 2,000 ms for the three sizes, and 500 ms for one error in the realistic template. The linearity test requires six times the nodes to cost under twelve times the time.

## Bundle size

Minified and gzip, browser target. All core exports: 41.5 KB and 13.4 KB. A consumer importing only `validateTemplateStructure`: 33.2 KB and 10.2 KB. Importing only `hashValue`: 7.0 KB and 2.9 KB. The validator library accounts for about 6 KB gzip of that.

## Browser and CSP evidence

`validation/core-browser.test.ts` serves a page with the header `Content-Security-Policy: default-src 'none'; script-src 'unsafe-inline'`, blocks every request except the page itself, and embeds the bundled core in the page. Inside that page `new Function` throws `EvalError` (a probe in the page proves it), and the core still validates two templates and hashes one with output identical to Node. This demonstrates that the core, including the validator, needs neither a backend nor code evaluation.

## Findings and decisions

- **Type system caught a design collision.** `barcode` declared its own numeric `height`, which collides with the common `height` size on every node. The duplicate was removed; barcode uses the common `height`.
- **Conformance test caught a bound mismatch.** The generator produced border widths above the schema maximum of 100. Generator ranges were aligned. This is the drift detection working as intended.
- **Performance.** A nested `if`/`then`/`else` discrimination chain (most frequent node types first) halved validation time against 15 independent `if`/`then` branches: 108 ms to 54 ms for 1,555 nodes, 615 ms to 316 ms for 9,331.
- **Hostile input cost.** A 10,001-node template took 1.37 s to reject (linear cost, two passes). `maxTemplateNodes` is now enforced in the pre-scan before the schema runs and its default is 5,000 (was 20,000 in the plan). Hosts can raise it up to its ceiling.
- **Asset references tightened.** `image.src` accepted any string up to 2,048 characters, including `javascript:`. It now must be an `asset:` identifier or an `https` URL without whitespace, quotes or angle brackets.
- **Keyword list.** `exclusiveMinimum`, `exclusiveMaximum`, `$schema` and `title` were added to the approved list in ADR 0008.
- **Test harness pitfalls found and fixed.** A meta-tag CSP is not enforced for pages set with `setContent`, and scripts injected with `addScriptTag` are exempt from the CSP's eval restriction. The final test serves the page with a real header and embeds the bundle in the page, and a probe proves eval is blocked there.
- **Package check refinement.** The check for `node:` in browser bundles matched an object key named `node` in the schema; it now looks for a quoted module specifier.

## Deviations

- The plan's M2 row listed semantic validation separately (M7); it is unchanged. Frame placement inside fixed regions, id uniqueness, component references and expression parsing remain M3 and M7 work.
- The published JSON Schema is exposed as the `TEMPLATE_SCHEMA` object from `docstudio/core`. A separate JSON file entry point would add a subpath export, which needs its own ADR, so none was added.

No architecture change was needed. The single new dependency is the one authorized by ADR 0008.
