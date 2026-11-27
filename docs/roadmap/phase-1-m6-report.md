# Phase 1, M6 report: registry contracts, built-in components and formatters

Branch `phase/1-core`. Scope was M6 only. M7 (semantic validation) has not been started. References: `docs/reference/registry.md`, ADR 0012.

## Result

Every M6 criterion passes locally (`pnpm run verify`, all steps, 422 tests, package check 18/18). Linux CI is recorded at the end.

| #   | Criterion                                                                                                               | Result       | Evidence                                                                                                                                                                                                                                                      |
| --- | ----------------------------------------------------------------------------------------------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | Contracts with core facets only; definitions frozen on registration                                                     | Pass         | `registry/types.ts`; test that registered definitions and slot lists are frozen and copied                                                                                                                                                                    |
| F2  | Independent registries; duplicates, invalid and prototype-unsafe names rejected; own-property lookups; default registry | Pass         | `registry/registry.test.ts`: eight invalid names, duplicate keeps the first, `__proto__`, `constructor`, `toString` and `hasOwnProperty` do not resolve, registries independent                                                                               |
| F3  | 14 built-ins match the schema; slots agree                                                                              | Pass         | A test compares `BUILTIN_TYPES` with `NODE_TYPES` minus `component`; the type table forces a definition per node type at compile time; a property test over 100 generated templates shows walking `childSlots` reaches exactly the nodes a generic walk finds |
| F4  | Built-in `date`, `number`, `currency`, `percent`, `boolean`; locales; no exceptions                                     | Pass         | Exact English output, Arabic and Urdu fragments, determinism, invalid inputs, options, zones, codes and locale yield `undefined`; a property test runs 300 random inputs for each of five locales including invalid ones; custom registration and duplicates  |
| F5  | Integration with evaluator and binder; hostile names                                                                    | Pass         | Formatting inside expressions and bindings, a failed format becomes missing under the policy, `__proto__`, `constructor` and `toString` give `UNKNOWN_FORMATTER`, a throwing formatter gives `FORMATTER_FAILURE`                                              |
| F6  | Performance and governance                                                                                              | Pass locally | Below; two budget tests; ADR 0012; reference doc                                                                                                                                                                                                              |

## Benchmarks

Median, macOS x64, Node 24, 100,000 evaluator calls (`validation/artifacts/benchmarks/core-m6-formatters.json`):

| Formatter | Per call |
| --------- | -------- |
| currency  | 1.07 us  |
| number    | 1.01 us  |
| percent   | 0.98 us  |
| date      | 1.59 us  |
| boolean   | 98 ns    |

Budgets: 600 ms for 100,000 currency calls and 900 ms for 100,000 date calls. Cost is dominated by `Intl` itself; the cached `Intl` objects mean construction is paid once per distinct option set.

## Findings and decisions

- **Free-form date strings are refused.** `Date.parse` accepts engine-specific formats, so only ISO 8601 strings and epoch milliseconds are formatted.
- **Cache growth is bounded.** Options are template-supplied, so each registry holds at most 256 cached `Intl` formatters per kind and clears when full. Tested across 273 distinct currency and digit combinations.
- **Locale-dependent output.** Arabic and Urdu strings come from the runtime's ICU data. Their tests assert stable fragments and English is asserted exactly. Documented as a limit.
- **`component` is not a built-in definition.** It is a reference resolved in M9.
- **Generic walker test needed a slot exclusion.** The first run of the property test found an extra node: nodes inside a `component` node's `slots` are intentionally outside `childSlots` because they belong to the referenced component. The generic walk now skips `slots`, matching the documented scope.
- **Lint and ordering fixes.** Replaced a type assertion with a type guard for date styles, and fixed the sorted order of two codes in the diagnostics test.

## Changes to earlier milestones

Two new diagnostic codes, `INVALID_REGISTRATION` and `DUPLICATE_REGISTRATION`. No dependency was added, no architecture change, no schema change.

## CI

Linux CI run 46046581818 on `phase/1-core` (commit `b4f094b`): build, policy, test, lint, typecheck and security all succeeded.
