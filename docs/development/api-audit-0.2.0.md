# Designer public API audit for 0.2.0

This audit classifies every export of `docstudio/designer` as it stood in 0.1.0 (163 names) and records what 0.2.0 does with it. Removed exports are listed with a replacement or the reason that none is needed.

## Method

- The export list is `src/designer/index.ts` at 0.1.0 (163 names).
- For each name the audit searched the source tree (other files of the designer module), the tests, the documentation (user guide, UI architecture, developer articles, reference), the examples and the validation workspace. The counts below are the number of files that mention the name outside its defining file.
- A name is **Stable** when an application embedding the designer needs it, **Advanced** when it is documented or used by tests, examples or other exports for headless editing, data, expression or library work, **Internal implementation detail** when only the designer's own code uses it, and **Accidental or unnecessary** when it was exposed only because a neighbouring export needed a type or helper.
- No consumer outside this repository is known: 0.1.0 was published on 2026-11-29, and the only consumers in this repository are the example host, the documentation examples and the tests.

## Patches

| Export        | Kind  | Class    | 0.2.0    | Source | Docs | Examples | Tests |
| ------------- | ----- | -------- | -------- | ------ | ---- | -------- | ----- |
| `ApplyResult` | type  | Advanced | Retained | 0      | 0    | 0        | 0     |
| `Patch`       | type  | Stable   | Retained | 5      | 5    | 0        | 0     |
| `PatchOp`     | type  | Advanced | Retained | 2      | 0    | 0        | 0     |
| `PatchResult` | type  | Advanced | Retained | 0      | 0    | 0        | 0     |
| `applyOp`     | value | Advanced | Retained | 2      | 1    | 0        | 0     |
| `applyPatch`  | value | Advanced | Retained | 2      | 2    | 0        | 0     |

## Document model

| Export               | Kind  | Class                          | 0.2.0            | Source | Docs | Examples | Tests |
| -------------------- | ----- | ------------------------------ | ---------------- | ------ | ---- | -------- | ----- |
| `ContainerRef`       | type  | Stable                         | Retained         | 5      | 1    | 0        | 0     |
| `NodeEntry`          | type  | Stable                         | Retained         | 7      | 0    | 0        | 0     |
| `NodeIndex`          | type  | Stable                         | Retained         | 9      | 0    | 0        | 0     |
| `buildIndex`         | value | Advanced                       | Retained         | 8      | 0    | 2        | 1     |
| `containerPointer`   | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |
| `isDescendantOrSelf` | value | Internal implementation detail | Removed in 0.2.0 | 2      | 0    | 0        | 0     |
| `mapRdtId`           | value | Internal implementation detail | Removed in 0.2.0 | 4      | 0    | 0        | 0     |

## Node factories

| Export                     | Kind  | Class                     | 0.2.0            | Source | Docs | Examples | Tests |
| -------------------------- | ----- | ------------------------- | ---------------- | ------ | ---- | -------- | ----- |
| `NodeDefaults`             | type  | Stable                    | Retained         | 4      | 0    | 0        | 0     |
| `DEFAULT_FRAME`            | value | Accidental or unnecessary | Removed in 0.2.0 | 2      | 0    | 0        | 0     |
| `DEFAULT_NODE_FACTORIES`   | value | Advanced                  | Retained         | 2      | 0    | 0        | 2     |
| `COMPONENT_NODE_FACTORIES` | value | Advanced                  | Retained         | 2      | 2    | 0        | 0     |

## Commands

| Export        | Kind  | Class                          | 0.2.0            | Source | Docs | Examples | Tests |
| ------------- | ----- | ------------------------------ | ---------------- | ------ | ---- | -------- | ----- |
| `Command`     | type  | Stable                         | Retained         | 4      | 5    | 0        | 0     |
| `Plan`        | type  | Accidental or unnecessary      | Removed in 0.2.0 | 0      | 7    | 0        | 0     |
| `PlanContext` | type  | Accidental or unnecessary      | Removed in 0.2.0 | 0      | 0    | 0        | 0     |
| `SetTarget`   | type  | Stable                         | Retained         | 0      | 0    | 0        | 0     |
| `planCommand` | value | Internal implementation detail | Removed in 0.2.0 | 1      | 1    | 0        | 0     |

## Headless editor

| Export           | Kind  | Class  | 0.2.0    | Source | Docs | Examples | Tests |
| ---------------- | ----- | ------ | -------- | ------ | ---- | -------- | ----- |
| `Editor`         | type  | Stable | Retained | 2      | 9    | 0        | 1     |
| `EditorOptions`  | type  | Stable | Retained | 0      | 1    | 0        | 0     |
| `EditorState`    | type  | Stable | Retained | 2      | 1    | 0        | 0     |
| `ExecuteOptions` | type  | Stable | Retained | 0      | 0    | 0        | 0     |
| `ExecuteResult`  | type  | Stable | Retained | 0      | 0    | 0        | 0     |
| `createEditor`   | value | Stable | Retained | 4      | 4    | 3        | 3     |

## Designer component

| Export          | Kind  | Class  | 0.2.0    | Source | Docs | Examples | Tests |
| --------------- | ----- | ------ | -------- | ------ | ---- | -------- | ----- |
| `DesignerProps` | type  | Stable | Retained | 0      | 1    | 0        | 0     |
| `Designer`      | value | Stable | Retained | 1      | 32   | 3        | 3     |

## Built-in actions

| Export | Kind | Class | 0.2.0 | Source | Docs | Examples | Tests |
| ------ | ---- | ----- | ----- | ------ | ---- | -------- | ----- |

## Messages

| Export             | Kind  | Class  | 0.2.0    | Source | Docs | Examples | Tests |
| ------------------ | ----- | ------ | -------- | ------ | ---- | -------- | ----- |
| `Messages`         | type  | Stable | Retained | 3      | 3    | 0        | 0     |
| `DEFAULT_MESSAGES` | value | Stable | Retained | 1      | 1    | 0        | 0     |

## Geometry and drop resolution

| Export             | Kind  | Class                          | 0.2.0            | Source | Docs | Examples | Tests |
| ------------------ | ----- | ------------------------------ | ---------------- | ------ | ---- | -------- | ----- |
| `Box`              | type  | Internal implementation detail | Removed in 0.2.0 | 6      | 0    | 0        | 0     |
| `DropTarget`       | type  | Internal implementation detail | Removed in 0.2.0 | 2      | 0    | 0        | 0     |
| `Dragged`          | type  | Internal implementation detail | Removed in 0.2.0 | 3      | 0    | 0        | 0     |
| `Geometry`         | type  | Internal implementation detail | Removed in 0.2.0 | 1      | 1    | 0        | 0     |
| `GeoItem`          | type  | Accidental or unnecessary      | Removed in 0.2.0 | 1      | 0    | 0        | 0     |
| `Point`            | type  | Accidental or unnecessary      | Removed in 0.2.0 | 0      | 0    | 0        | 0     |
| `insertionIndex`   | value | Internal implementation detail | Removed in 0.2.0 | 0      | 0    | 0        | 0     |
| `moveCommandIndex` | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |
| `resolveDrop`      | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |

## Frame editing math

| Export           | Kind  | Class                          | 0.2.0            | Source | Docs | Examples | Tests |
| ---------------- | ----- | ------------------------------ | ---------------- | ------ | ---- | -------- | ----- |
| `FrameValue`     | type  | Internal implementation detail | Removed in 0.2.0 | 2      | 0    | 0        | 0     |
| `Guide`          | type  | Internal implementation detail | Removed in 0.2.0 | 1      | 1    | 0        | 2     |
| `Handle`         | type  | Internal implementation detail | Removed in 0.2.0 | 1      | 1    | 0        | 0     |
| `SnapResult`     | type  | Accidental or unnecessary      | Removed in 0.2.0 | 0      | 0    | 0        | 0     |
| `SnapTargets`    | type  | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |
| `moveFrame`      | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |
| `nudgeFrame`     | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |
| `resizeFrame`    | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |
| `rotateFrame`    | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |
| `snapMove`       | value | Internal implementation detail | Removed in 0.2.0 | 0      | 0    | 0        | 0     |
| `snapTargetsFor` | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |

## Field metadata

| Export            | Kind  | Class                          | 0.2.0            | Source | Docs | Examples | Tests |
| ----------------- | ----- | ------------------------------ | ---------------- | ------ | ---- | -------- | ----- |
| `FieldKind`       | type  | Accidental or unnecessary      | Removed in 0.2.0 | 0      | 0    | 0        | 0     |
| `FieldSpec`       | type  | Internal implementation detail | Removed in 0.2.0 | 6      | 0    | 0        | 0     |
| `ParsedValue`     | type  | Accidental or unnecessary      | Removed in 0.2.0 | 0      | 0    | 0        | 0     |
| `nodeFields`      | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 1     |
| `parseFieldValue` | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |
| `styleFields`     | value | Internal implementation detail | Removed in 0.2.0 | 4      | 0    | 0        | 1     |

## Canvas output

| Export            | Kind  | Class    | 0.2.0    | Source | Docs | Examples | Tests |
| ----------------- | ----- | -------- | -------- | ------ | ---- | -------- | ----- |
| `CanvasInput`     | type  | Advanced | Retained | 0      | 0    | 0        | 0     |
| `CanvasOutput`    | type  | Advanced | Retained | 0      | 0    | 0        | 0     |
| `buildCanvasHtml` | value | Advanced | Retained | 4      | 2    | 0        | 1     |

## Function and formatter descriptors

| Export                          | Kind  | Class                          | 0.2.0            | Source | Docs | Examples | Tests |
| ------------------------------- | ----- | ------------------------------ | ---------------- | ------ | ---- | -------- | ----- |
| `FormatOption`                  | type  | Advanced                       | Retained         | 2      | 0    | 0        | 0     |
| `FormatterDescriptor`           | type  | Advanced                       | Retained         | 4      | 0    | 0        | 0     |
| `FunctionDescriptor`            | type  | Advanced                       | Retained         | 0      | 0    | 0        | 0     |
| `FunctionGroup`                 | type  | Internal implementation detail | Removed in 0.2.0 | 0      | 0    | 0        | 0     |
| `BUILTIN_FORMATTER_DESCRIPTORS` | value | Advanced                       | Retained         | 2      | 1    | 0        | 0     |
| `FUNCTION_DESCRIPTORS`          | value | Advanced                       | Retained         | 3      | 2    | 0        | 0     |
| `FUNCTION_GROUPS`               | value | Internal implementation detail | Removed in 0.2.0 | 2      | 0    | 0        | 0     |
| `OF_FUNCTIONS`                  | value | Internal implementation detail | Removed in 0.2.0 | 2      | 0    | 0        | 0     |
| `arityOf`                       | value | Internal implementation detail | Removed in 0.2.0 | 2      | 0    | 0        | 0     |
| `describeFormatter`             | value | Advanced                       | Retained         | 2      | 1    | 0        | 0     |
| `functionsIn`                   | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |

## Expression editing

| Export              | Kind  | Class                          | 0.2.0            | Source | Docs | Examples | Tests |
| ------------------- | ----- | ------------------------------ | ---------------- | ------ | ---- | -------- | ----- |
| `EditResult`        | type  | Advanced                       | Retained         | 1      | 0    | 0        | 0     |
| `ExprAt`            | type  | Accidental or unnecessary      | Removed in 0.2.0 | 1      | 0    | 0        | 0     |
| `ExprKind`          | type  | Accidental or unnecessary      | Removed in 0.2.0 | 1      | 0    | 0        | 0     |
| `ExprStep`          | type  | Accidental or unnecessary      | Removed in 0.2.0 | 0      | 0    | 0        | 0     |
| `addArg`            | value | Advanced                       | Retained         | 1      | 2    | 0        | 0     |
| `defaultCall`       | value | Advanced                       | Retained         | 1      | 1    | 0        | 0     |
| `exprAt`            | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |
| `isExpr`            | value | Internal implementation detail | Removed in 0.2.0 | 9      | 0    | 0        | 0     |
| `isValidExpression` | value | Advanced                       | Retained         | 1      | 1    | 0        | 1     |
| `kindOf`            | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |
| `removeArg`         | value | Advanced                       | Retained         | 1      | 2    | 0        | 0     |
| `replaceAt`         | value | Advanced                       | Retained         | 1      | 1    | 0        | 0     |
| `setFallback`       | value | Advanced                       | Retained         | 1      | 1    | 0        | 0     |
| `setFunction`       | value | Advanced                       | Retained         | 1      | 2    | 0        | 0     |
| `setLiteral`        | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |
| `setOf`             | value | Advanced                       | Retained         | 1      | 1    | 0        | 0     |
| `setPath`           | value | Advanced                       | Retained         | 1      | 1    | 0        | 0     |
| `unwrapCall`        | value | Advanced                       | Retained         | 1      | 1    | 0        | 0     |
| `wrapInCall`        | value | Advanced                       | Retained         | 1      | 1    | 0        | 0     |

## Data context and paths

| Export               | Kind  | Class                          | 0.2.0            | Source | Docs | Examples | Tests |
| -------------------- | ----- | ------------------------------ | ---------------- | ------ | ---- | -------- | ----- |
| `CappedSample`       | type  | Advanced                       | Retained         | 0      | 0    | 0        | 0     |
| `DataContext`        | type  | Advanced                       | Retained         | 1      | 1    | 0        | 0     |
| `DataContextOptions` | type  | Advanced                       | Retained         | 0      | 0    | 0        | 0     |
| `NodeScope`          | type  | Advanced                       | Retained         | 7      | 0    | 0        | 0     |
| `PathChoice`         | type  | Advanced                       | Retained         | 0      | 0    | 0        | 0     |
| `SchemaScope`        | type  | Accidental or unnecessary      | Removed in 0.2.0 | 0      | 0    | 0        | 0     |
| `SchemaSource`       | type  | Advanced                       | Retained         | 0      | 0    | 0        | 0     |
| `ScopeSite`          | type  | Accidental or unnecessary      | Removed in 0.2.0 | 0      | 0    | 0        | 0     |
| `Truncation`         | type  | Advanced                       | Retained         | 1      | 0    | 0        | 0     |
| `capSample`          | value | Advanced                       | Retained         | 1      | 2    | 0        | 0     |
| `createDataContext`  | value | Advanced                       | Retained         | 3      | 3    | 0        | 0     |
| `filterChoices`      | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |
| `pathChoices`        | value | Advanced                       | Retained         | 4      | 1    | 0        | 0     |
| `scopeFor`           | value | Advanced                       | Retained         | 7      | 4    | 0        | 0     |
| `unknownPathIn`      | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |

## Expression preview

| Export              | Kind  | Class                          | 0.2.0            | Source | Docs | Examples | Tests |
| ------------------- | ----- | ------------------------------ | ---------------- | ------ | ---- | -------- | ----- |
| `Preview`           | type  | Advanced                       | Retained         | 2      | 13   | 0        | 2     |
| `PreviewOptions`    | type  | Advanced                       | Retained         | 0      | 0    | 0        | 0     |
| `PreviewPurpose`    | type  | Advanced                       | Retained         | 1      | 0    | 0        | 0     |
| `PreviewState`      | type  | Advanced                       | Retained         | 0      | 0    | 0        | 0     |
| `previewExpression` | value | Advanced                       | Retained         | 5      | 2    | 0        | 0     |
| `summarize`         | value | Internal implementation detail | Removed in 0.2.0 | 1      | 0    | 0        | 0     |

## Table helpers

| Export             | Kind  | Class                          | 0.2.0            | Source | Docs | Examples | Tests |
| ------------------ | ----- | ------------------------------ | ---------------- | ------ | ---- | -------- | ----- |
| `MappedColumn`     | type  | Accidental or unnecessary      | Removed in 0.2.0 | 0      | 0    | 0        | 0     |
| `allColumns`       | value | Internal implementation detail | Removed in 0.2.0 | 0      | 0    | 0        | 0     |
| `columnAtPosition` | value | Internal implementation detail | Removed in 0.2.0 | 0      | 0    | 0        | 0     |
| `visibleColumns`   | value | Internal implementation detail | Removed in 0.2.0 | 3      | 1    | 0        | 0     |

## Component library

| Export                | Kind  | Class    | 0.2.0    | Source | Docs | Examples | Tests |
| --------------------- | ----- | -------- | -------- | ------ | ---- | -------- | ----- |
| `Bump`                | type  | Stable   | Retained | 2      | 0    | 0        | 0     |
| `ComponentLibrary`    | type  | Stable   | Retained | 5      | 4    | 0        | 0     |
| `ComponentSummary`    | type  | Stable   | Retained | 4      | 0    | 0        | 0     |
| `PublishOutcome`      | type  | Stable   | Retained | 1      | 0    | 0        | 0     |
| `PublishRequest`      | type  | Stable   | Retained | 0      | 0    | 0        | 0     |
| `PublishedComponent`  | type  | Stable   | Retained | 3      | 0    | 2        | 1     |
| `VersionInfo`         | type  | Stable   | Retained | 0      | 0    | 0        | 0     |
| `COMPONENT_NAME`      | value | Stable   | Retained | 4      | 0    | 0        | 0     |
| `bumpVersion`         | value | Advanced | Retained | 1      | 1    | 0        | 0     |
| `contentHash`         | value | Advanced | Retained | 1      | 1    | 0        | 0     |
| `createMemoryLibrary` | value | Stable   | Retained | 2      | 4    | 3        | 1     |
| `latestVersion`       | value | Advanced | Retained | 3      | 0    | 0        | 0     |
| `libraryStore`        | value | Advanced | Retained | 3      | 1    | 0        | 0     |
| `sortVersions`        | value | Advanced | Retained | 3      | 0    | 0        | 0     |

## Publishing

| Export           | Kind  | Class    | 0.2.0    | Source | Docs | Examples | Tests |
| ---------------- | ----- | -------- | -------- | ------ | ---- | -------- | ----- |
| `PlanResult`     | type  | Advanced | Retained | 1      | 0    | 0        | 0     |
| `PublishInput`   | type  | Advanced | Retained | 0      | 0    | 0        | 0     |
| `PublishPlan`    | type  | Advanced | Retained | 0      | 1    | 0        | 0     |
| `executePublish` | value | Advanced | Retained | 2      | 1    | 1        | 0     |
| `planPublish`    | value | Advanced | Retained | 2      | 4    | 1        | 0     |

## References and pinning

| Export              | Kind  | Class                     | 0.2.0            | Source | Docs | Examples | Tests |
| ------------------- | ----- | ------------------------- | ---------------- | ------ | ---- | -------- | ----- |
| `Catalog`           | type  | Stable                    | Retained         | 3      | 1    | 0        | 0     |
| `CatalogEntry`      | type  | Stable                    | Retained         | 2      | 0    | 0        | 1     |
| `Dependent`         | type  | Advanced                  | Retained         | 1      | 1    | 0        | 0     |
| `RewriteResult`     | type  | Advanced                  | Retained         | 0      | 0    | 0        | 0     |
| `addImport`         | value | Advanced                  | Retained         | 2      | 1    | 0        | 0     |
| `findDependents`    | value | Advanced                  | Retained         | 3      | 3    | 0        | 0     |
| `referencesOf`      | value | Advanced                  | Retained         | 4      | 2    | 0        | 0     |
| `repin`             | value | Advanced                  | Retained         | 2      | 1    | 0        | 0     |
| `repinAll`          | value | Advanced                  | Retained         | 3      | 1    | 0        | 0     |
| `rewriteReferences` | value | Advanced                  | Retained         | 1      | 2    | 0        | 0     |
| `uniqueAlias`       | value | Accidental or unnecessary | Removed in 0.2.0 | 1      | 0    | 0        | 0     |

## Upgrade and rollback

| Export               | Kind  | Class    | 0.2.0    | Source | Docs | Examples | Tests |
| -------------------- | ----- | -------- | -------- | ------ | ---- | -------- | ----- |
| `Impact`             | type  | Advanced | Retained | 2      | 2    | 0        | 0     |
| `ImpactInput`        | type  | Advanced | Retained | 0      | 0    | 0        | 0     |
| `PinStatus`          | type  | Advanced | Retained | 1      | 0    | 0        | 0     |
| `libraryEntries`     | value | Advanced | Retained | 1      | 1    | 0        | 0     |
| `pinStatuses`        | value | Advanced | Retained | 2      | 1    | 0        | 0     |
| `previewRepin`       | value | Advanced | Retained | 1      | 1    | 0        | 0     |
| `upgradeAllToLatest` | value | Advanced | Retained | 1      | 1    | 0        | 0     |

## Component information

| Export          | Kind  | Class                     | 0.2.0            | Source | Docs | Examples | Tests |
| --------------- | ----- | ------------------------- | ---------------- | ------ | ---- | -------- | ----- |
| `declaredSlots` | value | Advanced                  | Retained         | 1      | 1    | 0        | 0     |
| `importsOf`     | value | Accidental or unnecessary | Removed in 0.2.0 | 2      | 0    | 0        | 0     |
| `planInstance`  | value | Advanced                  | Retained         | 1      | 1    | 0        | 0     |
| `propNames`     | value | Advanced                  | Retained         | 2      | 1    | 0        | 0     |
| `slotNames`     | value | Advanced                  | Retained         | 0      | 1    | 0        | 0     |

## Migration

| Export             | Kind  | Class  | 0.2.0    | Source | Docs | Examples | Tests |
| ------------------ | ----- | ------ | -------- | ------ | ---- | -------- | ----- |
| `MigrationOutcome` | type  | Stable | Retained | 2      | 0    | 0        | 0     |
| `MigrationStatus`  | type  | Stable | Retained | 0      | 0    | 0        | 0     |
| `isPending`        | value | Stable | Retained | 1      | 1    | 0        | 0     |
| `prepareTemplate`  | value | Stable | Retained | 1      | 2    | 0        | 1     |

## Module marker

| Export               | Kind  | Class    | 0.2.0    | Source | Docs | Examples | Tests |
| -------------------- | ----- | -------- | -------- | ------ | ---- | -------- | ----- |
| `DESIGNER_MODULE_ID` | value | Advanced | Retained | 0      | 0    | 0        | 0     |

## Added in 0.2.0

| Export            | Kind | Class  |
| ----------------- | ---- | ------ |
| `ActionHandlers`  | type | Stable |
| `ActionOption`    | type | Stable |
| `DesignerActions` | type | Stable |
| `DocumentPayload` | type | Stable |

## Totals

The four action types added in 0.2.0 are not counted here. Retained names plus the four new types give the 111 names of the 0.2.0 public API.

| Class                          | Exports |
| ------------------------------ | ------- |
| Stable                         | 32      |
| Advanced                       | 75      |
| Internal implementation detail | 40      |
| Accidental or unnecessary      | 16      |
| Total at 0.1.0                 | 163     |
| Removed                        | 56      |
| Retained                       | 107     |

## Removed exports and migration

Every removed name had no use outside the designer module except the documentation tests, which now import `nodeFields` and `styleFields` from the module file. The designer works the same: the code still exists, it is just no longer part of the public surface.

| Removed                                                                                                                                             | Use instead                                                                                                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `planCommand`, `Plan`, `PlanContext`                                                                                                                | `editor.execute(command)`. Planning is internal to the editor                                                                                                                                                                 |
| `resolveDrop`, `insertionIndex`, `moveCommandIndex`, `Box`, `DropTarget`, `Dragged`, `Geometry`, `GeoItem`, `Point`                                 | No replacement. Drop resolution is internal to the canvas. Move nodes with the `move` and `insert` commands                                                                                                                   |
| `moveFrame`, `nudgeFrame`, `resizeFrame`, `rotateFrame`, `snapMove`, `snapTargetsFor`, `FrameValue`, `Guide`, `Handle`, `SnapResult`, `SnapTargets` | No replacement. Frame math is internal. Set a node's frame with `editor.execute({ kind: 'set', ... path: ['frame'] })`                                                                                                        |
| `nodeFields`, `styleFields`, `parseFieldValue`, `FieldKind`, `FieldSpec`, `ParsedValue`                                                             | Read the JSON schema: `TEMPLATE_SCHEMA` from `docstudio/core`                                                                                                                                                                 |
| `FUNCTION_GROUPS`, `FunctionGroup`, `OF_FUNCTIONS`, `arityOf`, `functionsIn`                                                                        | `FUNCTION_DESCRIPTORS` (retained) and `EXPRESSION_FUNCTIONS` from `docstudio/core`                                                                                                                                            |
| `exprAt`, `kindOf`, `setLiteral`, `isExpr`, `ExprAt`, `ExprKind`, `ExprStep`                                                                        | The retained operations `setPath`, `setFunction`, `addArg`, `removeArg`, `replaceAt`, `setFallback`, `setOf`, `wrapInCall`, `unwrapCall` and `isValidExpression`. An expression is a JSON object with a `path` or an `fn` key |
| `filterChoices`, `unknownPathIn`, `SchemaScope`, `ScopeSite`                                                                                        | `pathChoices(scope)` and `scopeFor` (retained)                                                                                                                                                                                |
| `summarize`                                                                                                                                         | `previewExpression` (retained)                                                                                                                                                                                                |
| `MappedColumn`, `allColumns`, `columnAtPosition`, `visibleColumns`                                                                                  | No replacement. Table column mapping is internal to the table designer                                                                                                                                                        |
| `uniqueAlias`, `importsOf`                                                                                                                          | `addImport` and `referencesOf` (retained)                                                                                                                                                                                     |
| `containerPointer`, `isDescendantOrSelf`, `mapRdtId`, `DEFAULT_FRAME`                                                                               | No replacement. Internal document model helpers                                                                                                                                                                               |

## Other breaking changes in 0.2.0

- The `onOpenVersion` prop of `Designer` is removed together with the View control of the library. Read published versions with `ComponentLibrary.get`.
- The `Messages` type loses `view`, `closeView`, `readOnlyJson`, `usedBy`, `noDependents`, `direct` and `through` in `messages.library`, and gains the `actions` group and a few library strings.
- The page number tool label is `Pg number`. The canvas frame has an `aria-label` instead of a `title`.
- The component name rule is unchanged (letters, digits, underscore and hyphen). Earlier documentation also listed the dot, which was wrong and is corrected.

## Follow-up candidates

- Several retained advanced exports are documented only in one table row. Decide before 1.0 whether the expression editing operations and the data context helpers stay public.
- `buildCanvasHtml` includes designer specific canvas chrome. `renderDocument` from `docstudio` is the stable way to produce document HTML.
