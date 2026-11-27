---
name: test-and-verify
description: Run the full applicable verification suite and report actual results. Use before committing, before opening a pull request, and after any non-trivial change.
---

# Test and verify

Run from the repository root and report real output.

1. `pnpm run policy` (comments, em dashes, attribution, secrets, structure, module boundaries, package manifest).
2. `pnpm run licenses`.
3. `pnpm run format:check`, `pnpm run lint`, `pnpm run typecheck`.
4. `pnpm run test`. Include browser tests when a rendering or designer file changed; they require Chromium (`pnpm --filter document-studio-validation exec playwright install chromium`).
5. `pnpm run build`, then `pnpm run package:check` (pack, clean install, subpath resolution, types, bundle inspection).
6. `pnpm run audit:deps`.

Or run `pnpm run verify` for all of the above in order.

Report each step as passed or failed with the failing output. Do not assume a result. If a step fails, fix the cause; do not weaken the check. If a step cannot run (missing network, missing browser), say so explicitly and mark it as not executed.
