# Phase 7 design: page number formats

Status: proposal for owner approval. Nothing in this document is implemented.

Covers capability 9 of the approved order, the last of the current phase 7 capability list.

## Scope for this slice

The old `phase-7-plan.md` workstream line for page numbers was broader: "style set, start offset, restart per section, hide on first, any text in the format." The current owner-approved order narrows capability 9 to "page-number formats," and ADR 0060 sized it as "extends `pageNumber.format` options, smallest and most schema-only of the four." This proposal keeps that narrow scope: **only the numeral style** (decimal, roman, alphabetic). "Hide on first" is already solvable today with `page.regions`' `show: "notFirst"` (capability 2-4, no new schema needed). A start offset and restart-per-section are out of scope here: they change what number pagination counts from, a different and larger problem (the counting mechanism itself, not how a count is displayed), and are not part of what ADR 0060 sized or the current owner-approved line names. Flagging this narrowing explicitly, as every prior capability's scope question has been.

## Goal

Let `pageNumber.format`'s `{n}` and `{total}` print as lowercase or uppercase roman numerals or letters, not only decimal digits, the same way a book's front matter uses roman numerals and its body uses decimal. Domain neutral: a certificate's roman-numeral page count and a report's decimal one are the same mechanism.

## Schema (1.1.0, additive)

One new property on `pageNumber`, `counterStyle`, not named `style` because every node already has a `style` (the CSS-like formatting object), and reusing that name for a different concept would be confusing:

```json
{ "id": "p", "type": "pageNumber", "format": "Page {n} of {total}", "counterStyle": "lowerRoman" }
```

| Value        | Renders `{n}` as (page 4 shown)       |
| ------------ | ------------------------------------- |
| `decimal`    | `4` (default, today's only behaviour) |
| `lowerRoman` | `iv`                                  |
| `upperRoman` | `IV`                                  |
| `lowerAlpha` | `d`                                   |
| `upperAlpha` | `D`                                   |

These five map directly to the CSS `<counter-style>` keywords `decimal`, `lower-roman`, `upper-roman`, `lower-alpha`, `upper-alpha` (camelCase in the template, matching every other camelCase enum in this schema, kebab-case only where CSS itself requires it). No new expression function, no new binding scope: `counterStyle` is a plain enum, not bindable, the same as `barcode.format`.

## Why this touches four render paths, not one

A page number currently renders four different ways depending on target and context (`src/render/nodes.ts`'s `pageNumber` case), and each needs separate, concrete handling:

1. **Screen preview and the body context**: `{n}`/`{total}` are substituted with the literal string `"1"` today. This becomes "format the number 1 (or whatever the preview page is) through the chosen counter style," a small, self-contained conversion function, the same trust model `barcode`/`qr`/`icon` already use for self-generated content.
2. **Print target, inside a header or footer**: the format becomes a CSS `@page` margin box using `counter(page)`/`counter(pages)` (`src/render/page.ts`'s `marginContent`). CSS already supports this natively: `counter(page, upper-roman)` is a real, standard second argument. This path needs the style threaded from the node into `marginContent`/`marginBoxes`, nothing invented.
3. **PDF target, inside a conditional region needing the furniture overlay** (`page.regions` with a `show` other than `all`, or an `auto` height region): the format becomes `FURNITURE_PAGE_NUMBER_MARKER`/`FURNITURE_TOTAL_PAGES_MARKER`, two fixed marker strings substituted with the real number, per page, by `src/server/furniture.ts`'s `substitutePageNumbers`, after the furniture HTML is already built once and reused. This path needs the chosen style to survive from node to that later substitution step, since the furniture HTML is written before any specific page's number is known.
4. **PDF target, the common case with no conditional regions**: the format becomes Chromium's own `<span class="pageNumber"></span>`/`<span class="totalPages"></span>`, filled in directly by Chromium's PDF generation. This is the one case with no way to ask for a different numeral style: Chromium's header and footer template substitution for these two special classes always writes a plain decimal string, with no documented hook, CSS or otherwise, to change that. This is long-established Playwright, Puppeteer and Chromium behaviour, not something this project controls; it can be verified with a small spike before implementation if the owner wants it confirmed rather than taken as given.

Case 4 is the one real design decision: a document that wants a non-decimal page number on the actual PDF output cannot get it through Chromium's own substitution, so getting it right there means routing through the furniture overlay instead, the same mechanism `page.regions`' conditional `show` rules already force for the same underlying reason (Chromium's native template mechanism cannot do something a template asked for). Concretely: `needsRegionOverlay` (`src/render/regions.ts`) gains a second trigger, alongside today's "`show` is not `all`": header, footer or any region's children contain a `pageNumber` node whose `counterStyle` is not `decimal`. A document using only the default style is completely unaffected and never pays this cost; only a document that actually asks for roman or alphabetic numbers on its PDF pays the existing, proven overlay mechanism's cost, exactly the same trade-off `page.regions` already made for conditional content.

## Compile

`counterStyle` passes through unchanged when present, the same as `format` today (optional in the RDT, defaulted to `decimal` at render time, not at compile time, so the RDT stays minimal when a template never sets it).

## Test matrix

| Area                   | Cases                                                                                                                                                                                                                                                            |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema                 | All five `counterStyle` values; an invalid value rejected; 1.0.0 documents unaffected (no `counterStyle` key)                                                                                                                                                    |
| Compile                | Passes through unchanged; absent defaults to `decimal` only at render                                                                                                                                                                                            |
| Render                 | Screen and print targets format `{n}`/`{total}` correctly for all five styles at several page numbers (1, 4, 9, 40, 2026, to exercise multi-digit roman and multi-letter alpha); print's `@page` margin box uses the matching `counter(..., <css-keyword>)`      |
| Overlay forcing        | A document with only `page.header`/`page.footer` (no `page.regions`) and a non-decimal `counterStyle` is routed through the furniture overlay; the same document with `decimal` (or no `counterStyle`) is not                                                    |
| Furniture substitution | The styled marker survives from furniture HTML generation to per-page substitution and produces the correct styled number on at least two different pages of a real multi-page PDF                                                                               |
| Regression             | The four reference documents (all `decimal`, implicit or explicit) are unaffected and their pinned HTML hashes stay identical; a document with `page.regions` already exercising the overlay for `show` rules is unaffected when its page numbers stay `decimal` |

## Bundle risk (read before approving)

Unlike capability 6 (bound image `src`), this is not a cheap, localized change: it touches `page.ts` (CSS generation), `regions.ts` (the overlay trigger, needing a small tree walk to find a non-decimal `pageNumber` inside arbitrary nesting), `server/furniture.ts` (marker substitution) and `nodes.ts` (the screen and body conversion), plus two small, self-contained roman-numeral and alphabetic conversion functions. ADR 0060's reasoned estimate for this capability (300 to 1,200 bytes) assumed the narrower "extends `pageNumber.format` options" framing and did not anticipate the overlay-forcing logic this design's case 4 requires. Current headroom after capability 8 is thin on two of four entries (`render` 2,938 and 868 bytes, `root` 1,544 and 448 bytes); this capability has a real chance of landing nearer the top of that range or past it. As with every other capability, implement and measure before deciding whether a further budget decision is needed, rather than requesting one in advance; given the thinner starting headroom, report the schema and compile slice's cost immediately, before writing the render and overlay-forcing slice, so a tight number is caught early rather than after the more expensive work is already done.

## Decisions for the owner

1. Approve the narrowed scope: numeral style only, no start offset, no restart per section (both out of scope, not rejected).
2. Approve the schema (`pageNumber.counterStyle`, five values, default `decimal`) and the name `counterStyle` (chosen to avoid colliding with the universal `style` property).
3. Approve forcing the furniture overlay when a non-decimal style is used outside a conditional region, the same way `page.regions`' `show` rules already force it, as the only way to get a correctly-styled number onto the actual PDF given Chromium's fixed decimal substitution for `class="pageNumber"`.
4. Decide whether to spike-verify the Chromium decimal-only claim first (cheap, mirrors the watermark spike) or accept it as already-established platform behaviour and proceed straight to implementation.
5. Accept the bundle risk framing above: measure after the schema and compile slice and again after the render and overlay-forcing slice, reporting both before deciding on any budget question, rather than assuming the ADR 0060 reasoned range holds.
