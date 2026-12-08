# Phase 7 design: images from data

Status: proposal for owner approval. Nothing in this document is implemented.

Covers capability 6 of the approved order: images from data.

## Goal

Let an `image` node's `src` be a bound expression (a patient photo, a signature, a per-tenant logo) in addition to the fixed literal asset reference it accepts today. The feature is domain neutral: any document type that needs a per-record picture (an ID card photo, a product thumbnail, a signature block) is served the same way.

## Why this is a small change, not a new mechanism

`image.src` is the only field in the schema that identifies an asset by a literal string with no way to bind it. Every other field that might vary per record (`text.content`, `qr.value`, `barcode.value`, `fieldListItem.value`) is already typed as `Expr`, the one declarative AST, where a literal value and a bound value are both just an `Expr`: `Expr = null | boolean | number | string | PathExpr | CallExpr` (`src/core/template/types.ts:14`). Bringing `src` into that same type is the entire schema change; nothing new is invented.

## Schema (1.1.0, additive)

`ImageNode.src` changes from `string` (pattern-constrained to `asset:...` or an `https://` URL) to `Expr`.

```json
{ "id": "logo", "type": "image", "src": "asset:logo.png" }
```

```json
{ "id": "patientPhoto", "type": "image", "src": { "path": "patient.photoAssetId" } }
```

| Property | Type             | Notes                                                                                          |
| -------- | ---------------- | ---------------------------------------------------------------------------------------------- |
| `src`    | `Expr`, required | A literal asset reference (as today) or a bound expression that resolves to one at render time |
| `alt`    | string           | Unchanged                                                                                      |
| `fit`    | enum             | Unchanged                                                                                      |

No new node type, no new sub-schema, no new binding scope, no new expression function and no `NODE_TYPES` change: `image` already exists.

### Why the literal-reference check moves, and stays equally strict

Today, `ASSET_REFERENCE` is a JSON Schema `pattern` on `src`, so a template with a malformed literal source (not `asset:...` or `https://...`) is rejected at schema-validation time. An `Expr` field cannot carry that pattern at the schema level, because a `PathExpr`/`CallExpr`/bound value cannot be checked against a string pattern before data exists. The check moves to `validateTemplateSemantics` (`src/core/validation/semantic.ts`), the same place `fieldList`'s duplicate-item-id check and `table`'s structural checks already live: when `node.src` is a literal `string` (not an object), it is checked against the existing `ASSET_REFERENCE` pattern and rejected with the existing `ASSET_REJECTED` diagnostic code (`src/core/diagnostics.ts`, currently only raised by render's `imageSource`) if it does not match. When `src` is a bound expression, this static check is skipped, exactly as no static check exists today for what a bound `qr.value` or `table` cell will evaluate to.

This preserves today's guarantee for every template that still uses a literal `src` (same pattern, same strictness, just enforced in semantic validation instead of JSON Schema) and asks nothing new of bound sources, because the next point closes that gap at render time regardless.

### Why a bound source needs no new runtime guard

`render/nodes.ts`'s `renderImage` already reads `src` through `textOf(node['src'])`, a generic `unknown -> string` coercion (`src/render/common.ts:34`), and hands the result to `imageSource` (`src/render/assets.ts`), which independently re-validates that the string is `asset:...` or a plain `https://` address, resolves it through the host's `AssetResolver`, and checks size and magic bytes, regardless of whether that string came from a literal template value or a bound one. This function does not change: it has no idea today whether `src` was literal, and does not need to know tomorrow. A bound source that resolves to a hostile or malformed string is rejected by exactly the same code path that already rejects a malformed literal one today; there is no new attack surface.

## Compile and RDT

`src` compiles and binds exactly like `qr.value`: `env.binder.bindText(env.expression(node.src, '{origin}/src'), ctx.scope).text` (`src/core/compile/build.ts`, next to the existing `case 'image':`). The missing-data policy is whatever `bindText` already does for `qr.value` today; no new policy is introduced. The RDT's image node keeps `src: string` exactly as it is now; the RDT shape does not change, because the resolved value is a string either way.

## Rendering

No render change. `render/nodes.ts`'s `renderImage` and `render/assets.ts`'s `imageSource` are unchanged, because they already operate on a plain resolved string regardless of its origin (confirmed by reading both files: `textOf` is type-agnostic, `imageSource` re-validates independently of compile). This is the one respect in which capability 6 differs from capability 5 (`fieldList` needed a new render case): here the render path was already generic enough to carry a bound value without modification.

## Test matrix

| Area             | Cases                                                                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema           | Literal `asset:` and `https://` sources still accepted; a `PathExpr`/`CallExpr` source accepted structurally; 1.0.0 declared documents keep today's `string`-only behaviour (no regression)                                                       |
| Semantic         | A malformed literal string source (not `asset:...` or `https://...`) is rejected with `ASSET_REJECTED`; a bound source of any shape is never rejected statically                                                                                  |
| Compile          | A bound `src` resolves to the data value's string form; a literal `src` resolves unchanged; missing data follows the existing `qr.value` policy; deterministic hashes                                                                             |
| Render           | A bound `src` that resolves to a valid asset reference renders exactly as a literal one does today; one that resolves to an invalid or missing value is rejected by the existing `ASSET_REJECTED`/`ASSET_NOT_FOUND` render diagnostics, unchanged |
| Regression guard | The four reference documents (all use literal `image.src`) are unaffected and their pinned HTML hashes stay identical; existing image rendering tests pass unchanged                                                                              |
| Demonstration    | At least two unrelated document types (phase-7-plan.md's own rule): one non-medical (for example a per-order product photo or a per-tenant logo bound from data) alongside an EMR patient-photo reference                                         |

## Limitations and trade-offs for v1

- No position, crop or radius controls. `phase-7-plan.md`'s older capability-5 line ("bound `src`, position, crop, radius") is broader than this slice; `memory`'s approved order narrows capability 6 to the bound `src` alone, matching ADR 0060's own description of it ("render reuses the existing image path almost unchanged"). Crop and radius stay a later decision if a workload needs them.
- No asset-identifier interpolation (for example `"asset:logos/" + tenantId + ".png"`) beyond what the existing expression function set already supports through a `CallExpr`; nothing new is added to that set.
- The designer's inspector field for `src` (today presumably a plain text input, to confirm when implementing) continues to accept only a literal string in v1; authoring a bound `src` is JSON-only, consistent with how `fieldList` and page regions shipped.

## Bundle impact

Unlike `fieldList`, this does not add a render case. The expected cost is `core` only: the `Expr` type change to `ImageNode.src`, the new semantic check, and the compile-side `bindText` call, by analogy with `qr`'s equivalent compile code (a handful of lines). `core` has the most headroom of any entry under ADR 0060 (124,880 / 41,560 budget against 116,680 / 37,568 measured, 6,200 / 3,392 bytes free before ADR 0060's own addition). `render` and `designer` are expected to show zero or near-zero delta, since no new render branch is added; this is measured and reported after the schema/compile commit, same discipline as every prior capability, not assumed in advance.

## Decisions for the owner

1. Approve changing `ImageNode.src` from `string` to `Expr`, with the literal-reference pattern check moved to semantic validation (`ASSET_REJECTED`) rather than a JSON Schema pattern.
2. Approve that a bound `src` gets no new static validation beyond what already exists for `qr.value`/`barcode.value`, relying on render's existing `imageSource` re-validation for both literal and bound sources, as described above.
3. Approve that position, crop and radius are out of scope for this slice (narrower than the old `phase-7-plan.md` capability-5 line, matching the owner-approved current order in memory).
4. Approve JSON-only authoring for a bound `src` in v1 (the designer's image inspector field, if one exists today, is not redesigned in this slice).
