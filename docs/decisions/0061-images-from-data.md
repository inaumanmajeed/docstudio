# 0061 Images from data

## Status

Accepted by the owner for phase 7 on 2026-12-08 as capability 6 under schema 1.1.0 (ADR 0050).

## Context

`image.src` was the only field in the schema that identifies something per-record (an asset) with no way to bind it, unlike `text.content`, `qr.value`, `barcode.value` and `fieldListItem.value`, which are all already typed as `Expr`. A document that needs a per-record picture (a patient photo, a signature, a per-tenant logo) could not express that without this change. Full design and rationale: `docs/roadmap/phase-7-images-from-data-design.md`.

## Decision

1. `ImageNode.src` changes from `string` (JSON Schema `pattern`-constrained to `asset:...` or a plain `https://` address) to `Expr`, the same union `qr.value` and `barcode.value` already use. No new node type, no new sub-schema, no new binding scope, no new expression function.
2. The literal asset-reference format check moves from a JSON Schema `pattern` to `validateTemplateSemantics` (`src/core/validation/semantic.ts`): when `src` is a literal `string`, it is checked against the existing asset-reference pattern and rejected with the existing `ASSET_REJECTED` diagnostic code if it does not match, exactly as strict as today. When `src` is a bound expression, no static check applies, the same as today for `qr.value`/`barcode.value`.
3. `src` compiles and binds exactly like `qr.value`: one expression, resolved to a string, the same missing-data policy. The RDT's image node keeps `src: string` unchanged.
4. No render change. `render/nodes.ts`'s `renderImage` and `render/assets.ts`'s `imageSource` already operate on a plain resolved string through a type-agnostic coercion (`textOf`) and independently re-validate it (asset identifier or plain `https://` address, resolver lookup, size and magic-byte checks) regardless of whether that string was literal or bound. A bound source is rejected by exactly the render-time path that already rejects a malformed literal source today.
5. Scope for this slice is the bound `src` alone: no position, crop or radius control, and no designer inspector change (a bound `src` is JSON-only in v1, matching how `fieldList` and page regions shipped). This narrows the older `phase-7-plan.md` capability-5 line to what the owner-approved current order (capability 6) actually describes.

## Consequences

- Schema 1.0.0 documents and 1.1.0 documents with a literal `image.src` are unaffected: the same pattern is checked with the same strictness, just in semantic validation instead of JSON Schema, so no existing valid template becomes invalid and no existing invalid template becomes valid.
- No new diagnostic code: the existing `ASSET_REJECTED` code is reused for the literal-format check at validate time, in addition to its existing use at render time.
- Expected bundle cost is `core` only (schema, compile); `render` and `designer` are expected to show zero or near-zero delta, to be measured and reported after the schema/compile commit against the ADR 0060 headroom, not assumed in advance.
- Position, crop and radius controls, and a designer inspector field for a bound `src`, remain open for a later decision if a workload needs them.
