# Phase 7 investigation: info-block schema and compile bundle cost

Status: investigation, requested by the owner before deciding on the designer budget for capability 5. Nothing in this document changes approved decisions; `docs/decisions/0057-reusable-info-block-layouts.md` stands as written.

## What triggered this

The schema, compile and RDT slice for `fieldList` (ADR 0057) was implemented test first, with no render case yet, matching the step order in `phase-7-info-block-next-command`. Measuring it immediately (ADR 0057 decision 9) showed the designer entry already over its minified budget, before the render case was even written:

| Entry    | Budget (min/gzip) | Before            | After (first measurement) |
| -------- | ----------------- | ----------------- | ------------------------- |
| designer | 393,500 / 124,000 | 392,045 / 123,332 | 394,297 / 123,827         |

The owner asked for a shrink investigation before any budget change, the same process used for page regions (`phase-7-renderer-splitting-investigation.md`).

## Method

Per-file bundle contribution was measured directly from source with esbuild (`bundle: true, minify: true, treeShaking: true, platform: 'browser'`, the same peers externalized as `scripts/package-check.ts` uses for the designer entry), reading `metafile.outputs[...].inputs[path].bytesInOutput` for `src/designer/index.ts`. This was run once against the branch before this slice (`git stash`) and once after, isolating the byte delta per source file rather than only the aggregate total.

## Per-file delta

| File                                                                                             | Before | After first measurement |      Delta |
| ------------------------------------------------------------------------------------------------ | -----: | ----------------------: | ---------: |
| `src/core/compile/field-list.ts` (new)                                                           |      0 |                   1,240 |     +1,240 |
| `src/core/template/schema.ts`                                                                    |  8,075 |                   8,489 |       +414 |
| `src/core/validation/semantic.ts`                                                                |  3,995 |                   4,329 |       +334 |
| `src/core/schema-assist/bindings.ts`                                                             |  3,723 |                   3,884 |       +161 |
| `src/core/compile/build.ts`                                                                      |  4,258 |                   4,303 |        +45 |
| `src/core/registry/builtins.ts`                                                                  |    482 |                     524 |        +42 |
| `src/core/composite/expand.ts`                                                                   |  4,088 |                   4,104 |        +16 |
| Everything else touched (`compile.ts`, `table.ts`, registry, schema-assist beyond `bindings.ts`) |        |                         |          0 |
| **Total**                                                                                        |        |                         | **+2,252** |

This matches the measured aggregate delta (394,297 − 392,045 = 2,252) exactly.

## What was found shrinkable, and what was not

`src/core/compile/field-list.ts` carried its own copy of the literal-plus-bound text run binder (`labelRuns`), duplicating the private `textRuns` helper already in `src/core/compile/build.ts`. This duplication exists for a real reason elsewhere in the module (`table.ts` does the same for its cell binding, to avoid a `build.ts` to `table.ts` to `build.ts` import cycle, since `build.ts` imports both per-node compile modules), but `fieldList`'s label binding is structurally identical to `text.content`'s, not merely similar, so it was worth extracting rather than accepting twice.

Fix: moved the shared logic into a new `src/core/compile/text-runs.ts` (no dependency on `build.ts`), imported by both `build.ts` and `field-list.ts`. No import cycle, no behavior change (pointer strings reported in diagnostics are identical; `src/core/compile/field-list.test.ts`, `compile.test.ts`, `semantic.test.ts`, `schema-assist.test.ts` and `tests/html-stability.test.ts` all pass unchanged).

Measured result:

| Entry    |           Minified |               Gzip |
| -------- | -----------------: | -----------------: |
| designer |            394,013 |            123,814 |
| core     |            116,680 |             37,568 |
| render   | 44,367 (unchanged) | 16,622 (unchanged) |

Saved 284 bytes minified (and a matching amount in `core`, which flows through to `designer` one for one since `designer` bundles `core` directly). Remaining overage: **394,013 − 393,500 = 513 bytes minified**. Gzip is not over budget (123,814 of 124,000, 186 bytes headroom).

What was considered and not pursued, with reasons:

- **`src/core/template/schema.ts` (+414 bytes):** this is the JSON Schema data for `node_fieldList` and `fieldListItem`, the largest single remaining delta. It is data, not logic, already at the minimum property set ADR 0057 approved (6 node properties, 4 item properties). Shrinking it further means cutting an already-approved property, which is a schema change, not a bundle optimization, and out of scope for this investigation.
- **`src/core/validation/semantic.ts` (+334 bytes):** `checkFieldList`'s duplicate-item-id loop is structurally identical to three existing blocks in the same file (import aliases, page region ids, table column ids), each with its own wording. A shared helper could save bytes across all four, but retrofitting the three existing, already-tested call sites is a larger and riskier change than this gap justifies for 513 bytes, and was not attempted.
- **`src/core/schema-assist/bindings.ts` (+161 bytes) and `src/core/composite/expand.ts` (+16 bytes):** both are minimal, single-case additions already at the size of the smallest comparable cases (`qr`/`barcode`). Nothing to cut without removing behavior.

## Conclusion (schema and compile slice)

A genuine, safe shrink was found and applied (284 bytes). What remains is 513 bytes minified, against data (an approved schema) and glue code already at the size of its nearest comparable node types. Gzip, the measure that matters for transfer size, is not over budget for designer, core or render. This reads as the page-regions budget (ADR 0056) having been set with enough headroom for exactly that feature and nothing added after it, not as a sign that `fieldList`'s implementation is heavier than it should be. ADR 0058 raised `designerEntry` by the measured shortfall plus a small margin; `pnpm run package:check` passed 29 of 29 after it.

## Render case

With ADR 0058 in place, the `fieldList` render case (`src/render/field-list.ts`: a CSS grid container, one item per field, `stacked` or `inline` layout, `labelStyle`/`valueStyle` resolution, reusing `escapeCell`, `renderRuns`, `classAttr` and the now-shared `styleDeclarations` from `table.ts`) was measured the same way, isolated for the `docstudio/render` entry (`src/render/index.ts`) as well as `designer`:

| Entry    | Before (with ADR 0058) |            Budget |             After |               Over by |
| -------- | ---------------------: | ----------------: | ----------------: | --------------------: |
| render   |        44,367 / 16,622 |   44,800 / 16,700 |   45,508 / 16,978 |             708 / 278 |
| designer |      394,013 / 123,814 | 394,200 / 124,000 | 395,170 / 124,138 |             970 / 138 |
| root     |       159,822 / 53,218 |  163,840 / 53,248 |  160,976 / 53,552 | 0 minified / 304 gzip |

Per-file breakdown of the render entry's growth (`src/render/index.ts`, same esbuild metafile method, before and after `git stash`):

| File                                                            | Before | After |  Delta |
| --------------------------------------------------------------- | -----: | ----: | -----: |
| `src/render/field-list.ts` (new)                                |      0 | 1,106 | +1,106 |
| `src/render/nodes.ts` (one switch case)                         |  4,714 | 4,751 |    +37 |
| `src/render/table.ts` (`styleDeclarations` exported, same body) |  4,362 | 4,354 |     −8 |
| Everything else                                                 |        |       |      0 |

Unlike the compile slice, there was nothing to extract here: `field-list.ts` already reuses every shared helper available (`escapeCell`, `renderRuns`, `classAttr`, `listOf`, `isRecord`, `warn` from `common.ts`; `length`, `oneOf` from `css-values.ts`; `styleDeclarations` from `table.ts`, exported for this purpose rather than duplicated). The 1,106 bytes are the grid container, the per-item loop with span clamping, and the `stacked`/`inline` branch, none of it repeated from elsewhere. For comparison, `table.ts`'s renderer, a substantially larger feature (columns, rows, footer, rules, zebra, spans, widths), is 4,354 bytes; 1,106 bytes for a grid of label/value pairs is proportionate, not inflated.

This is the third capability in a row (after the two page-regions ADRs, 0055 and 0056) to need a bundle budget increase on first measurement, each time with little or no further headroom found on investigation. That pattern, not this one slice, is the thing worth a decision.
