---
description: Run all applicable quality checks and report actual results
allowed-tools: Bash(pnpm run *), Bash(pnpm exec *), Bash(git status:*), Bash(git diff:*)
---

Use the test-and-verify skill. Run `pnpm run verify` from the repository root. Report each step as passed, failed or not executed, with failing output quoted. Do not modify tests or configuration to make a step pass.
