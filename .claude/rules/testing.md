# Testing rules

- Every behaviour change ships with tests in the same commit.
- Pure logic (binding, expressions, config cascade, migrations, validation): unit tests, including property-based tests (`fast-check`) for evaluators and parsers.
- Document output: golden tests. Template plus data produces an RDT snapshot; RDT produces an HTML snapshot. Update snapshots only with a reviewed explanation.
- Rendering and layout: PDF tests in a pinned Chromium with bundled fonts. Check page count, extracted text order, font embedding and raster comparison with a documented tolerance.
- Right-to-left: every rendering feature that touches text, alignment or tables needs an RTL case.
- Security: a test for each untrusted-input defence (injected markup, hostile style values, prototype keys in paths, oversized input, deep nesting).
- Designer: browser tests for interactions (insert, move, resize, undo/redo, keyboard).
- Regression: every fixed bug gets a test that fails without the fix.
- Test behaviour through public APIs. Do not assert on private implementation details.
- Never weaken, delete or skip a test to get a green run. A skipped test needs a documented reason and a tracked follow-up.
- Tests must be deterministic: fixed fonts, fixed clock, seeded randomness, no network.
- Report actual results. Do not claim a suite passed without running it.
