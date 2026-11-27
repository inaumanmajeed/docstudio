# Phase 1, M1 report: foundations

Branch `phase/1-core`. Scope was M1 only: types, diagnostics, limits, JSON Pointer helpers, canonical JSON and SHA-256. M2 (schema and structural validation) and M3 (expressions) have not been started. Reference: `docs/reference/core-foundations.md`.

## Result

Every M1 acceptance criterion passes locally and on Linux CI (run 46037074382: policy, lint, typecheck, test, build and security all passed, including the performance budget tests on the CI runner).

| #   | Criterion                                                                                                                                     | Result       | Evidence                                                                                                                                                                                                                                                                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | Diagnostics type, collector with cap and truncation marker, every code tested                                                                 | Pass         | `diagnostics.test.ts`; four codes, each exercised by tests                                                                                                                                                                                                                                                  |
| A2  | One `Limits` type, defaults, ceilings, validated and frozen overrides                                                                         | Pass         | `limits.test.ts`: invalid, unknown, inherited, own `__proto__` and non-plain inputs                                                                                                                                                                                                                         |
| A3  | Canonical JSON: deterministic, order-independent, RFC 8785 serialization, rejects non-JSON, iterative, never throws, no mutation, single pass | Pass         | `canonical.test.ts`: independent reference implementation over 500 arbitrary JSON values, round-trip idempotence, key-order independence, 12 rejected value kinds, getters and revoked proxies, 10,000-level nesting for arrays and objects, cycles, every limit, frozen inputs, `fc.anything` never throws |
| A4  | SHA-256: NIST vectors, chunk invariance, equals platform, lone surrogates, incremental                                                        | Pass         | `sha256.test.ts`: four NIST vectors including one million `a`, every length 0 to 200, multi-byte and surrogate cases, 500 random strings against `node:crypto`, arbitrary chunkings including splits inside surrogate pairs                                                                                 |
| A5  | `hashValue` equals SHA-256 of canonical text; key-order independent; golden hashes; streaming                                                 | Pass         | `hash.test.ts`: four golden hashes (two are the well-known hashes of `{}` and `{"a":1}`), streaming check that chunks are small and number over a thousand, 300 random comparisons with the platform                                                                                                        |
| A6  | Isolation: Node-free and DOM-free typecheck, boundaries, zero runtime dependencies                                                            | Pass         | `pnpm run typecheck` runs `tsconfig.core.json` (`lib: ES2023`, `types: []`); policy passes; root `package.json` still has no `dependencies`                                                                                                                                                                 |
| A7  | Benchmarks and budget tests                                                                                                                   | Pass         | Table below; `perf.test.ts`                                                                                                                                                                                                                                                                                 |
| A8  | Governance                                                                                                                                    | Pass locally | `pnpm run verify`: policy, main contents, licenses, format, lint, both typechecks, 163 tests, build, package check (17 of 17), audit                                                                                                                                                                        |

Core entry size: all M1 exports together are 9.4 KB minified and 3.8 KB gzip (a consumer importing a single symbol gets about 120 bytes after tree shaking). The tarball is 9.3 KB with 28 files and still contains no tests, fixtures or sources.

## Benchmarks

Median milliseconds on macOS 15 x64, Node 24.20; the generated templates are deterministic (`template-generator.fixture.ts`). Raw data: `validation/artifacts/benchmarks/core-m1.json`. Run with `pnpm run bench`.

| Template           | Nodes  | KiB   | Canonicalize | hashValue | Baseline JSON.stringify | Baseline stringify plus platform sha256 |
| ------------------ | ------ | ----- | ------------ | --------- | ----------------------- | --------------------------------------- |
| small template     | 259    | 40    | 0.64         | 1.17      | 0.13                    | 0.20                                    |
| realistic template | 1,555  | 243   | 3.96         | 7.01      | 0.89                    | 1.37                                    |
| large template     | 9,331  | 1,468 | 30.68        | 43.58     | 6.24                    | 9.52                                    |
| stress template    | 55,987 | 8,913 | 355.26       | 267.15    | 42.82                   | 62.23                                   |

Budget tests (`perf.test.ts`) allow 50, 100, 500 and 3,000 ms for the four sizes, which is 14 to 85 times the measured hashing times, because CI runners can be several times slower than a laptop. A linearity test checks that six times the nodes costs less than twelve times the time.

## Performance work

- Traversal is a single iterative pass. Input is neither cloned nor re-parsed. Diagnostic paths are built lazily from the traversal stack only when a failure occurs.
- `hashValue` streams canonical chunks straight into an incremental SHA-256 that encodes UTF-8 into its block buffer, so no full canonical string and no byte array are allocated.
- A bounded cache (at most 4,096 entries, strings up to 32 characters) serializes the repeated keys and short strings that template JSON is full of.
- Measured effect: collecting output into a chunk array and joining cost about 32 ms of 54 ms on the 9,331-node template; plain string concatenation brought canonicalization from 54.5 ms to 33.6 ms (38 percent faster) with identical output. The cache gave a further 15 to 20 percent. Both were kept because the tests and golden hashes are unchanged.
- Remaining cost is mostly the traversal itself (about 21 ms for 9,331 nodes) and SHA-256 in TypeScript (about 80 MB/s). Neither is a bottleneck for a once-per-compile or once-per-publish operation, so further micro-optimization was not pursued.

## Decisions and deviations

- The plan listed `hashTemplate(value) -> string`. The implemented API is `hashValue(value, limits?)`, which returns a result with diagnostics, so that hashing arbitrary input never throws. Later milestones wrap it for templates.
- The planned benchmark approach was the test runner's benchmark mode. Vitest 5 no longer exports it, and a new dependency was not justified, so a small dependency-free harness lives in `scripts/bench` (with its own tests).
- A separate typecheck (`tsconfig.core.json`) now enforces the no-DOM, no-Node-types rule for `src/core`; the shared typecheck includes Node types and could not.
- Build and policy exclude `*.test.ts`, `*.bench.ts` and `*.fixture.ts` from the published output and from external-import rules.
- The package check now derives the expected root entry exports from the core and render entries instead of a fixed list.

No architecture change was needed and no new dependency was added.

## Not done in M1 by design

Template types and schema (M2), semantic validation (M2 and M7), expressions (M3), configuration (M4), binding (M5), registry (M6), migrations (M8), composites (M9) and compile (M10). The `@cfworker/json-schema` dependency is added when M2 first uses it.
