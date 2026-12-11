# DocStudio 5.4 design system reference

Source: Stitch project `projects/6653303160354984975`, design system node `node_11101692046048889282` ("DocStudio - Design System"), retrieved via `mcp__stitch__list_design_systems`. Source field reports `harness`, version `1`. Values below are copied from the retrieved `designMd` and `manifestJson`, not re-derived from screenshots.

Name: "DocStudio 5.4, Minimal Creative Studio". Statement: a canvas-first, cool-neutral creative studio with split floating toolbars, crisp white panels, deep ink typography, selective violet-indigo accents, and documented interactive states.

## 1. Overview

A canvas-first, split-floating studio architecture. Split floating toolbar clusters, a floating layer/schema panel, and a contextual properties inspector sit over an open cool-neutral workspace (`#F1F5F9`), keeping the printable A4 document as the hero.

Layout shape (from `designMd`): `100vh` workspace, `16px` outer padding, `16px` gaps between floating panels, split `44px` top-left and top-right toolbar islands, a `260px` floating left panel, a central A4 canvas, a `288px` floating right inspector, and a bottom-centered `40px` command pill.

This layout model does not match the current designer shell (`src/designer/Designer.tsx`), which uses a fixed top toolbar plus docked side panels in a CSS grid (`.dsd-root{display:grid;grid-template:auto minmax(0,1fr)/minmax(0,1fr)}`). Implementing this design system requires a shell restructuring, not a token swap. See `docs/roadmap/phase-9-ui-implementation-architecture.md`.

## 2. Color tokens

Two palettes are present in the retrieved data: a `surface` light/dark pair, and a full Material-style token list with `light`/`dark` variants in the `designMd` YAML. The `designMd` YAML block is authoritative (it is the one marked for component authoring); the top-level `colors` array in `manifestJson` duplicates most of the same roles with slightly different literal values for `background`/`surface`/`outline` (dark-mode-biased). This discrepancy is flagged, not silently resolved.

```yaml
colors:
  success: "#059669"
  on-success: "#1C1C1C"
  success-container: "#ECFDF5"
  on-success-container: "#065F46"
  warning: "#D97706"
  on-warning: "#2A2A2A"
  warning-container: "#FFFBEB"
  on-warning-container: "#92400E"
  binding: "#6D28D9"
  on-binding: "#FFFFFF"
  binding-container: "#F5F3FF"
  on-binding-container: "#5B21B6"
  light:
    primary: "#4F46E5"
    on-primary: "#FFFFFF"
    primary-container: "#EEF2FF"
    on-primary-container: "#312E81"
    secondary: "#2563EB"
    on-secondary: "#FFFFFF"
    secondary-container: "#EFF6FF"
    on-secondary-container: "#1E40AF"
    tertiary: "#0891B2"
    on-tertiary: "#070707"
    tertiary-container: "#ECFEFF"
    on-tertiary-container: "#155E75"
    error: "#DC2626"
    on-error: "#FFFFFF"
    error-container: "#FEF2F2"
    on-error-container: "#991B1B"
    background: "#F1F5F9"
    on-background: "#0F172A"
    surface: "#FFFFFF"
    surface-dim: "#E2E8F0"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F8FAFC"
    surface-container: "#F1F5F9"
    surface-container-high: "#E2E8F0"
    surface-container-highest: "#CBD5E1"
    on-surface: "#0F172A"
    surface-variant: "#F8FAFC"
    on-surface-variant: "#475569"
    outline: "#64748B"
    outline-variant: "#E2E8F0"
    inverse-surface: "#0F172A"
    inverse-on-surface: "#F8FAFC"
    inverse-primary: "#A5B4FC"
    shadow: "#0F172A"
    scrim: "#0F172A"
  dark:
    primary: "#A5B4FC"
    on-primary: "#1E1B4B"
    primary-container: "#312E81"
    on-primary-container: "#E0E7FF"
    secondary: "#93C5FD"
    on-secondary: "#1E3A8A"
    secondary-container: "#1E40AF"
    on-secondary-container: "#DBEAFE"
    tertiary: "#67E8F9"
    on-tertiary: "#164E63"
    tertiary-container: "#155E75"
    on-tertiary-container: "#CFFAFE"
    error: "#FCA5A5"
    on-error: "#7F1D1D"
    error-container: "#991B1B"
    on-error-container: "#FEE2E2"
    background: "#0B0F19"
    on-background: "#F1F5F9"
    surface: "#111827"
    surface-dim: "#0B0F19"
    surface-bright: "#1F2937"
    surface-container-lowest: "#090D16"
    surface-container-low: "#161E2E"
    surface-container: "#1E293B"
    surface-container-high: "#283548"
    surface-container-highest: "#334155"
    on-surface: "#F1F5F9"
    surface-variant: "#1E293B"
    on-surface-variant: "#94A3B8"
    outline: "#7C8BA1"
    outline-variant: "#283548"
    inverse-surface: "#F1F5F9"
    inverse-on-surface: "#0F172A"
    inverse-primary: "#4F46E5"
    shadow: "#000000"
    scrim: "#000000"
```

Binding fields (data-bound text/values) use the dedicated `binding` / `binding-container` tokens so bound content is visually distinct from static copy. This is a product convention, not just a color choice: it must be preserved by whatever renders "this field is bound to `path.to.field`" in the new UI (the existing `BindPopover.tsx` and `dsd-root` badges will need the equivalent treatment).

Diagnostics severity mapping (errors, warnings, info) uses `error-container`, `warning-container` and `secondary-container` respectively, consistent with `src/designer/Problems.tsx`'s existing three-severity model.

## 3. Typography

Two families: Inter (UI, headings) and JetBrains Mono (JSON, expressions, bindings, tabular measurements). Neither is currently bundled or referenced in `src/designer`. **Resolved direction (decision C): bundled local WOFF2 is preferred, subject to measured package-size impact; no reliance on Google Fonts or any other external runtime font service.** Both Inter and JetBrains Mono are distributed under the SIL Open Font License 1.1, one of the license families this project's contract already pre-approves for fonts (`CLAUDE.md`: "permissive licenses only: MIT, Apache-2.0, BSD, ISC, OFL for fonts"), so licensing itself is not a blocker. What remains open, and is explicitly deferred to implementation phase 1 rather than decided here: the exact weights to bundle (the design system only uses weights 400, 500 and 600 of Inter and weight 400 of JetBrains Mono, so a full family is not needed), the subset (Latin plus the punctuation actually used, not every glyph either family ships), and the measured byte cost against the `designerEntry` budget (405300 B minified / 127400 B gzip today) before committing to bundling over a host-override point. Hosts should be able to override the fonts where the design system's CSS custom properties make that possible, consistent with "host applications integrate through interfaces." No font file has been added, subset, or measured by this document; this section records the decision and the open measurement, not an implementation.

```yaml
typography:
  headline-md: { fontFamily: Inter, fontSize: 22px, fontWeight: 600, lineHeight: 30px, letterSpacing: -0.3px }
  headline-sm: { fontFamily: Inter, fontSize: 18px, fontWeight: 600, lineHeight: 24px, letterSpacing: -0.2px }
  title-md: { fontFamily: Inter, fontSize: 15px, fontWeight: 600, lineHeight: 20px, letterSpacing: -0.1px }
  title-sm: { fontFamily: Inter, fontSize: 14px, fontWeight: 600, lineHeight: 20px, letterSpacing: -0.1px }
  body-md: { fontFamily: Inter, fontSize: 14px, fontWeight: 400, lineHeight: 20px, letterSpacing: 0px }
  body-sm: { fontFamily: Inter, fontSize: 13px, fontWeight: 400, lineHeight: 18px, letterSpacing: 0px }
  label-lg: { fontFamily: Inter, fontSize: 13px, fontWeight: 500, lineHeight: 18px, letterSpacing: 0px }
  label-md: { fontFamily: Inter, fontSize: 12px, fontWeight: 500, lineHeight: 16px, letterSpacing: 0px }
  label-sm: { fontFamily: Inter, fontSize: 12px, fontWeight: 600, lineHeight: 16px, letterSpacing: 0.3px }
  mono-md: { fontFamily: "JetBrains Mono", fontSize: 13px, fontWeight: 400, lineHeight: 19px, letterSpacing: 0px }
  mono-sm: { fontFamily: "JetBrains Mono", fontSize: 12px, fontWeight: 400, lineHeight: 16px, letterSpacing: 0px }
```

The manifest's `tokens.type` array duplicates these eleven styles with matching values (cross-checked, no discrepancies found).

## 4. Spacing

```yaml
spacing:
  px-1: 4px
  px-2: 8px
  px-3: 12px
  px-4: 16px
  px-5: 20px
  px-6: 24px
  panel-pad: 16px
  toolbar-h: 44px
```

## 5. Borders and radii

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  full: 9999px
```

Floating panels and toolbar islands use `lg` (12px); internal controls and inputs use `md` (8px) or `DEFAULT` (6px); status/command pills use `full`. Border color for panel outlines is `outline-variant` (`#E2E8F0` light, `#283548` dark) at `1px`.

## 6. Shadows and elevation

Floating white panels sit above the `#F1F5F9` canvas with a `1px` `#E2E8F0` border and a soft ambient shadow: `0 2px 8px rgba(15,23,42,0.04), 0 12px 32px -8px rgba(15,23,42,0.08)`. The A4 document canvas itself carries a deeper, unspecified "paper shadow" (exact values not given in the retrieved manifest, marked unspecified until a screen's HTML confirms the literal box-shadow).

## 7. Motion

```yaml
motion:
  state-change: { duration: 160ms, delay: 0ms, timingFunction: cubic-bezier(0.2, 0, 0, 1) }
  panel-toggle: { duration: 200ms, delay: 0ms, timingFunction: cubic-bezier(0.2, 0, 0, 1) }
```

All hover, selection, tab-switch and contextual-toolbar transitions run in this range.

## 8. Icons

The design system does not register a bespoke icon set; sampled component HTML uses Google's `material-symbols-outlined` ligature font (for example `<span class="material-symbols-outlined">undo</span>`, `visibility`, `play_arrow`, `warning`, `data_object`, `link`). Icon sizes observed inline: `15px` to `18px` (`text-[18px]`, `text-[15px]`, `text-[16px]`).

This is a direct conflict with the existing engine: `docstudio/render`'s `createIconRegistry` (`src/render/icons.ts`) expects registered vector icon data (`IconNodeData`: `viewBox` plus path elements), not a ligature icon font, and the security rules forbid uncontrolled network access and arbitrary font loading for rendered documents. The conflict is scoped to the designer chrome only (toolbars, panels, never the rendered document itself), but the material-symbols font (or an equivalent self-hosted SVG icon set matching the same glyph names) must be vendored, not loaded from Google Fonts at runtime, consistent with how `src/designer/ui/icons.tsx` already inlines SVG path data for every icon it needs. Treat every `material-symbols-outlined` glyph name found during screen inventory as a required addition to `src/designer/ui/icons.tsx`'s `PATHS` table (as inline SVG), not as a new runtime font dependency. The exact glyph list is enumerated per screen in `docs/design/stitch-project-inventory.md`.

## 9. Component conventions (from the design system's sticker sheets)

Retrieved via the `components` array in the design system manifest, `source: harness`. Five component families, each with a `filePath` under `components/` and named variants (markup referenced below is Tailwind-class HTML from Stitch; it is a reference for intent and structure, not something copied verbatim into the published package, which ships no Tailwind):

| Component | id | Variants | Notes |
|---|---|---|---|
| Badge | `badge` | `badge-numeric`, `badge-status`, `badge-binding`, `badge-diagnostic-error`, `badge-diagnostic-warning`, `badge-diagnostic-info`, `badge-dot` | `role="status"`. Binding badge uses mono font plus `binding-container` colors. Diagnostic badges map 1:1 to the three `Diagnostic['severity']` values already in `docstudio/core`. |
| Button | `button` | `button-primary`, `button-secondary`, `button-primary-disabled`, `button-icon`, `button-icon-active`, `button-with-icon` | `h-7` (28px), matches the existing `.dsd-btn` and `.dsd-ibtn` 28px sizing already in `designer-css.ts`. Disabled state: `opacity-60`, `cursor-not-allowed`. Active icon button: `aria-pressed="true"` plus `primary-container` fill, same semantics as the current `[aria-pressed=true]` rule. |
| Input Field | `input-field` | `input-field-text`, `input-field-icon` | Text variant has a label, input, and a hint line ("Shown when binding key is null"). Icon variant is specifically a data binding key input: `link` icon, mono font, `binding`-tinted background and border, a dedicated bound-path input affordance beyond what `src/designer/PathPicker.tsx` currently renders as plain text. |
| Table | `table` | `table-standard` | Used here as a diagnostics or problems table (`Severity`/`Component`/`Message` columns), not the document table node. Do not conflate with the engine's `table` RDT node; this is UI chrome styling only. |
| Tabs | `tabs` | `tabs-horizontal`, `tabs-with-icon` | Full ARIA tablist/tab/tabpanel pattern. The `tabs-horizontal` sample literally lists "Layers / Components / Data" as tab labels (matches the existing `Tab` union in `Designer.tsx`: `'inspector' | 'data' | 'library' | 'json' | 'problems'`, though the label text differs, for example "Components" vs the current "library" tab). The `tabs-with-icon` sample lists "Problems / JSON" with `warning` and `data_object` icons, matching `Problems.tsx` and `JsonView.tsx` directly. |

## 10. States not fully covered above

| State | Styling |
|---|---|
| Default | Neutral surface (`#FFFFFF` or `#F8FAFC`) with `outline-variant` or transparent border |
| Hover | `surface-container-low` (`#F8FAFC`) fill, `on-surface` text; layer rows reveal secondary visibility affordances |
| Selected | `primary-container` fill, `on-primary-container` text, `primary` border and icon highlight |
| Active or pressed | Elevated `surface` tab pill with small shadow and `primary` text, or `primary-container` toggle fill |
| Focus | `1px` to `2px` `primary` ring, `surface` input fill |
| Disabled | `surface-container-high` fill at 60% opacity, `cursor: not-allowed` |
| Locked layer | `outline` colored lock icon |
| Hidden layer | 60% opacity, `visibility_off` icon |
| Loading | Unspecified in the retrieved manifest, no loading or skeleton pattern was present in the design system sticker sheets. Marked unspecified; check individual screen HTML (for example Publish and Version History, Diagnostics) for any spinner or skeleton markup during screen-by-screen review. |
| Empty state | Unspecified at the design-system level; check Template Library, Component Library and Diagnostics screens individually for empty-state markup. |
| Mobile-specific behavior | Not described at the design-system token level; captured per screen in the mobile screen instances (bottom navigation, drawers, bottom sheets), see `docs/design/stitch-project-inventory.md`. |

## 11. Voice and content

- Tone: understated, precise, technical.
- Capitalization: sentence case across all actions, labels and diagnostics (matches the project's documentation rule of sentence-case headings).
- Terminology: `Template`, `Layer`, `Block`, `Data binding`, `Preview`, `Publish`.
- Numbers and measurements: always `tabular-nums` with explicit units (`mm`, `pt`, `px`, `%`).

## 12. What is confirmed vs unspecified

Confirmed with exact values (this document): surface and semantic color tokens for light and dark, typography scale, spacing scale, radius scale, two motion durations and easings, five component family conventions, interaction-state rules, icon glyph usage pattern, voice rules.

Unspecified in the retrieved design-system manifest, not to be invented: the A4 canvas paper-shadow literal value; any loading or skeleton state; any empty-state pattern; the dark-mode activation mechanism (class, media query, or user setting) for the designer chrome itself; whether the two slightly divergent `background`/`surface`/`outline` values between the manifest's flat `colors` array and the `designMd` YAML dark palette are intentional layering (base Material tones vs. an applied theme) or an authoring inconsistency in Stitch. Screen-by-screen HTML (the next document) may resolve some of these; anything still unresolved after that pass is carried into `docs/roadmap/phase-9-readiness-report.md` as a blocker or open question.
