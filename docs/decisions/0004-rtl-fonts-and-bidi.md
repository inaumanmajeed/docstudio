# 0004: Right-to-left text, fonts and bidi isolation

Status: accepted

## Context

Gate G2 rendered Arabic, Urdu and mixed text in A4 PDFs and inspected the rasters, the fonts and the text layer. Evidence: `validation/artifacts/g2-rtl-fonts`.

## Decision

- Chromium shaping is used as is. Arabic and Urdu join and shape correctly, wrap, align to the start edge, and mirror RTL tables (first column on the right).
- Bundled fonts: Noto Sans, Noto Sans Arabic, Noto Naskh Arabic. All are embedded as subsets in the PDF. No system fonts are used.
- Noto Naskh Arabic is the default Urdu font. Noto Nastaliq Urdu renders authentically but its lines collide at line-height 1.4 and are clean at 2.2, so it is offered only as an opt-in font with a minimum line-height of 2.0.
- The renderer wraps every bound or formatted value in a bidi isolate (`<bdi>`), because unisolated hyphenated dates in an RTL paragraph display reversed (`2032-01-06` shows as `06-01-2032`). Isolating restores the intended order.
- Direction is carried on page, section and node. Logical CSS properties and `start`/`end` alignment are used.
- Fixed-region x offsets are measured from the physical left. A region marked as mirrored measures from the inline start, so an RTL certificate lands its elements at the right edge (verified to 0.15 mm).

## Consequences

- Known limitation: the PDF text layer for Arabic script is lossy. Extracted text comes back in visual order with presentation forms, dotless base letters and NUL characters. Visual output is correct, but copy, search and accessibility of Arabic-script text are degraded. Latin and numeric tokens inside RTL text extract intact. Phase 2 evaluates Playwright's `tagged` and `outline` options and any text-layer mitigation; until then this is a documented limitation.
- The font preload requirement from ADR 0003 applies to Arabic fonts used in headers and footers.
