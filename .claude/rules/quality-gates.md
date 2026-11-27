# Quality gates

## Local, before every commit

`pnpm run verify` runs, in order: policy, licenses, format check, lint, typecheck, tests, build, package check, dependency audit. Run the applicable subset while iterating and the full suite before committing.

## CI (runs on every push to phase and release branches and on every pull request)

`verify / policy`, `verify / lint`, `verify / typecheck`, `verify / test`, `verify / build`, `verify / security`. A check that did not execute does not count as passing.

## Failure behaviour

- Fix the cause. Do not disable a rule, loosen a type, skip a test or edit a threshold to get green.
- If a check is wrong, fix the check in a separate commit with an explanation.
- If CI fails for an environmental reason, document it and rerun; do not merge around it.

## Release requirements

A phase is complete when its exit criteria are met, CI is green on the phase branch, the completion report is written with real evidence, and the user has accepted it. Release to `main` is a separate, explicitly authorized act that publishes only the build output.
