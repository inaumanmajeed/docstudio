# Phase 1, M11 report: metadata and trace

Branch `phase/1-core`. Scope was M11 only. References: `docs/reference/rdt-and-compile.md`.

## Result

All M11 criteria pass locally. Linux CI is recorded at the end.

| #   | Criterion       | Result       | Evidence                                                                                                                                                                                                |
| --- | --------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K1  | Metadata fields | Pass         | `compile/meta.test.ts`: versions, migrations, three hashes, statistics (2 nodes, 3 table rows, 6 cells, 2 text runs), error and warning counts, component locks; no meta when the pipeline fails early  |
| K2  | Hashes          | Pass         | Template hash equal under key reordering and different data and equal to `hashTemplate`; tree hash changes with data; data hash opt-in and tree hash optional; component hash follows component content |
| K3  | Reproducibility | Pass         | 100 runs give one serialized meta; config-only change moves config and tree hashes but not the template hash                                                                                            |
| K4  | Trace           | Pass         | Off by default; identical tree, diagnostics and meta with it on; pointers, labels, states, fallback use and outcomes asserted; three cell entries per column; cap with truncation flag                  |
| K5  | `hashTemplate`  | Pass         | Undefined for undefined, functions, NaN, undefined members, BigInt; key-order independent                                                                                                               |
| K6  | Governance      | Pass locally | Reference updated, benchmark below, no comments                                                                                                                                                         |

## Benchmarks

Median, macOS x64, Node 24 (`validation/artifacts/benchmarks/core-m10-compile.json`):

| Variant                | 500 rows | 5,000 rows |
| ---------------------- | -------- | ---------- |
| tree hash off          | 2.4 ms   | 16.9 ms    |
| default (tree hash on) | 7.2 ms   | 51.9 ms    |
| tree and data hash     | 7.6 ms   | 63.9 ms    |
| trace on               | 7.1 ms   | 56.3 ms    |

Hashing the tree is the largest part of compile time (pure TypeScript SHA-256, no Node crypto, to stay browser-safe and dependency free). It is on by default for reproducibility and can be turned off. Existing 150 ms and 1.5 s budgets still hold with it on.

## Findings and decisions

- **Tree hashing used the input limits at first.** A test with a small `maxJsonNodes` produced a second `LIMIT_EXCEEDED` because the tree has many more JSON values than nodes. With default limits a document of roughly 50,000 table rows would have failed to hash for the same reason. The tree is now hashed against the ceiling limits (its size is bounded by compile's own budget), and a hash that cannot be computed is a warning rather than an error.
- **Data hash is opt-in.** It costs time and some hosts will not want a data fingerprint in logs.
- **Meta has no timing.** Durations are non-deterministic and belong to the host's monitoring; the benchmarks cover performance.
- **Traces contain data previews.** Documented as sensitive; nothing logs them.

No dependency, schema or architecture change.

## CI

Linux CI run 46052081559 on `phase/1-core` (commit `985f2f1`): all jobs succeeded.
