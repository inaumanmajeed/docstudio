# Phase 3, D1 report: foundations

Branch `phase/3-designer`. References: ADR 0020 to 0023.

## Result

| Criterion               | Result       | Evidence                                                                                                                                                  |
| ----------------------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| dnd-kit reassessment    | Pass         | ADR 0022: stay on `@dnd-kit/core` 6.3.1, `@dnd-kit/react` stays 0.x and is not adopted                                                                    |
| React and test tooling  | Pass         | `react`, `react-dom`, React types, `jsdom` and `@dnd-kit/core` pinned as dev dependencies, `@dnd-kit/core` declared as an optional peer, license check ok |
| Id mapping              | Pass         | `id-mapping.test.ts`: every `data-ds-id` of the four reference documents maps to a template node; repeater suffixes and component prefixes covered        |
| State and command types | Pass         | `commands.ts`, `editor.ts`, `model.ts`, `json-patch.ts`                                                                                                   |
| ADRs                    | Pass         | 0020 to 0023                                                                                                                                              |
| Governance              | Pass locally | policy accepts `.tsx`, `@dnd-kit/core` is an allowed optional peer, tests and fixtures are excluded from the build                                        |

## Notes

- No core change is needed: compiled ids are the template id plus a repeater suffix, and component internals carry the instance id and a colon as prefix.
- The policy and TypeScript settings now cover `.tsx` files, with the DOM library available to `src/designer` only through the shared build configuration; `tsconfig.core.json` still checks core without DOM types.
