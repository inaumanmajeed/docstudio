# Core API reference (Phase 1)

Everything is exported from `docstudio/core` (and the root `docstudio` entry, which re-exports core and render). All functions are synchronous and pure, never throw for any JSON input and report problems as diagnostics (`diagnostics.md`). Nothing evaluates JavaScript, touches the network, the DOM or Node APIs, or keeps state between calls. Registries and binders are values created by the caller.

## Compile

| Export                                                                           | Purpose                                                                                                      | Reference            |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------- |
| `compile`                                                                        | The whole pipeline: migrate, validate, configure, expand, bind, produce the RDT, metadata and optional trace | `rdt-and-compile.md` |
| `RDT_VERSION`, `Rdt*` types                                                      | The Resolved Document Tree contract                                                                          | `rdt-and-compile.md` |
| `CompileOptions`, `CompileResult`, `CompileMeta`, `CompileStats`, `CompileTrace` | Compile input and output types                                                                               | `rdt-and-compile.md` |

## Templates

| Export                                                                                   | Purpose                                                      | Reference                |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------ |
| `TEMPLATE_SCHEMA`, `TEMPLATE_SCHEMA_VERSION`, `NODE_TYPES`, template types               | Schema v1 and its TypeScript types                           | `template-schema.md`     |
| `validateTemplate`                                                                       | Structure then semantics (and optional data schema warnings) | `semantic-validation.md` |
| `validateTemplateStructure`, `isValidTemplate`, `validateTemplateSemantics`              | The two validation stages separately                         | `semantic-validation.md` |
| `migrate`, `createMigrationRegistry`, `parseVersion`, `compareVersions`, `formatVersion` | Versioned migration on read                                  | `migrations.md`          |

## Configuration

| Export                                                                                                     | Purpose                                | Reference          |
| ---------------------------------------------------------------------------------------------------------- | -------------------------------------- | ------------------ |
| `resolveConfig`, `enterSection`, `validateApplicationConfig`, `isApplicationConfig`, `createStyleResolver` | Cascade, locks, tokens, themes, styles | `configuration.md` |

## Expressions and binding

| Export                                                                                                                        | Purpose                                                 | Reference        |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ---------------- |
| `parseExpression`, `createEvaluator`, `evaluateExpression`, `rootScope`, `EXPRESSION_FUNCTIONS`, `isFunctionName`, `isTruthy` | The declarative expression engine                       | `expressions.md` |
| `createBinder`, `createItemCursor`, `enterItem`, `enterProps`, `checkJsonData`, `DEFAULT_PLACEHOLDER`                         | Scopes, missing-data policies, text, collections, trace | `binding.md`     |

## Registry and components

| Export                                                                                                | Purpose                                                         | Reference       |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | --------------- |
| `createRegistry`, `registerComponent`, `createDefaultRegistry`, `builtinDefinitions`, `BUILTIN_TYPES` | Component definition contracts and the 15 built-ins             | `registry.md`   |
| `createFormatterRegistry`, `registerFormatter`                                                        | Built-in date, number, currency, percent and boolean formatters | `registry.md`   |
| `expandComponents`, `extractDependencies`, `parseComponentRef`, `ComponentStore`                      | Pinned reusable components, slots, locks                        | `composites.md` |

## Schema-assisted help

| Export                                                                                      | Purpose                                                    | Reference          |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------ |
| `inferDataSchema`, `mergeSchemas`, `listBindingPaths`, `resolveSchemaPath`, `checkBindings` | Optional data schema inference and advisory binding checks | `schema-assist.md` |

## Foundations

| Export                                                                                               | Purpose                                 | Reference             |
| ---------------------------------------------------------------------------------------------------- | --------------------------------------- | --------------------- |
| `DIAGNOSTIC_CODES`, `createDiagnostic`, `createCollector`                                            | Diagnostics                             | `diagnostics.md`      |
| `DEFAULT_LIMITS`, `LIMIT_CEILINGS`, `normalizeLimits`                                                | Resource limits                         | `core-foundations.md` |
| `canonicalize`, `hashValue`, `hashTemplate`, `cloneJson`, `isJsonValue`, `isPlainObject`, JSON types | Canonical JSON, SHA-256 hashes, cloning | `core-foundations.md` |

## Guarantees

- **Purity.** Inputs are never mutated and outputs are new values; the same inputs give byte-identical canonical output.
- **Bounded work.** Depth, size, rows, expansion, evaluation steps, diagnostics and trace entries are limited (`core-foundations.md`), and exceeding a limit is a diagnostic.
- **Untrusted input.** Templates, data, configuration, schemas, components and migrations' outputs are validated at the boundary. Host-supplied code (formatters, migrations, component stores) runs in the host's trust domain.
- **Size.** The core entry is 106 KB minified and 34 KB gzip including its single runtime dependency, `@cfworker/json-schema`. The budget in `scripts/size-budget.json` fails `pnpm run package:check` when exceeded.
