# Phase 3, D9 report: quality

Branch `phase/3-designer`. References: `docs/reference/designer.md`, `docs/validation/phase-3-security-review.md`.

## Result

| Area            | Result               | Evidence                                                                                                                                                                                                                                                                                               |
| --------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Browser tests   | Pass                 | 71 Chromium tests in `tests/designer` (canvas 10, interaction 21, panels 23, accessibility 14, performance 3); Linux CI runs them on every push                                                                                                                                                        |
| Accessibility   | Pass with limitation | `accessibility.browser.test.ts`, 14 checks in both directions: accessible names in every panel, labelled regions and frame, valid roles, no duplicate ids, keyboard reach with visible focus, every command from the keyboard, live announcements, contrast of chrome text at 4.5 to 1, reduced motion |
| Right to left   | Pass with limitation | Every interaction, panel and accessibility check runs with right-to-left chrome; the right-to-left statement (Arabic and Urdu letters) is rendered mirrored on the canvas and compared byte for byte with the renderer; limits below                                                                   |
| Performance     | Pass                 | 1,000 nodes: load 0.8 s, command p95 36 ms, selection 220 ms. 10,000 nodes with a raised limit: load 7.3 s, command p95 221 ms, selection 1.1 s, longest task 4.6 s. At the default limit 10,000 nodes are refused with `LIMIT_EXCEEDED` and the page stays responsive                                 |
| Size budget     | Pass                 | `docstudio/designer` 189,197 bytes minified and 62,419 gzip against 215,040 and 73,728; `package:check` enforces it; core, render, pdf and root budgets unchanged                                                                                                                                      |
| Packaging       | Pass                 | `package:check` 23 of 23 on Linux: subpaths resolve, types resolve under NodeNext and Bundler with the consumer's React types, designer bundle contains no `playwright` or `node:` specifier, root entry exposes no designer export                                                                    |
| Security review | Pass                 | `docs/validation/phase-3-security-review.md`                                                                                                                                                                                                                                                           |

## Accessibility limitations

- The checks use Chromium's accessibility tree and explicit assertions. `axe-core` was evaluated and rejected: it is licensed MPL-2.0 and the project allows MIT, Apache-2.0, BSD, ISC and OFL only (`pnpm run licenses` failed). The checks are therefore not a full WCAG audit; they do not cover every success criterion, screen reader behaviour or colour use outside text contrast.
- The drag announcements during a pointer drag come from the default dnd-kit live region; the tests assert that a live region carries text and that undo, redo, insert, move and refused drops are announced by the designer.
- Contrast is computed for text in the editor chrome, not for canvas content, which is the user's document.

## Right-to-left limits

- The JSON view and numeric fields are forced left to right because they hold code and numbers.
- Text editing in the inspector uses the platform's bidi handling; there is no on-canvas text editing in this phase, so in-place bidi caret behaviour is not exercised.
- Handle and frame behaviour is physical left and top by design (ADR 0004); a mirrored handle layout was not added.
- Panel separators are mirrored (arrow keys grow the panel on the side they point toward).
