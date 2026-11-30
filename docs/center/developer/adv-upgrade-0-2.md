# Upgrading from 0.1.0 to 0.2.0

0.2.0 adds built-in designer actions and one-call helpers, and removes designer exports that were internal. Read this page if you import from `docstudio/designer`.

## New

- `onSubmit`, `onView`, `onPrint` and `actions` props of `Designer`. See [Built-in actions](article:ex-actions).
- `renderDocument` in `docstudio`, and `printHtml` in `docstudio/pdf`.
- `themes` prop of `Designer`, a drop-down for the Theme setting.
- Library: Insert follows the chosen Header, Body or Footer target.

## Removed

| Removed names                                                                                                                                       | What to do                                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `planCommand`, `Plan`, `PlanContext`                                                                                                                | Call `editor.execute(command)`                                                            |
| `resolveDrop`, `insertionIndex`, `moveCommandIndex`, `Box`, `DropTarget`, `Dragged`, `Geometry`, `GeoItem`, `Point`                                 | No replacement. Drop resolution is internal. Use the `insert` and `move` commands         |
| `moveFrame`, `nudgeFrame`, `resizeFrame`, `rotateFrame`, `snapMove`, `snapTargetsFor`, `FrameValue`, `Guide`, `Handle`, `SnapResult`, `SnapTargets` | No replacement. Frame math is internal. Set `frame` with a `set` command                  |
| `nodeFields`, `styleFields`, `parseFieldValue`, `FieldKind`, `FieldSpec`, `ParsedValue`                                                             | Read `TEMPLATE_SCHEMA` from `docstudio/core`                                              |
| `exprAt`, `kindOf`, `setLiteral`, `isExpr`, `ExprAt`, `ExprKind`, `ExprStep`                                                                        | Use `setPath`, `setFunction`, `addArg`, `replaceAt`, `wrapInCall` and `isValidExpression` |
| `FUNCTION_GROUPS`, `FunctionGroup`, `OF_FUNCTIONS`, `arityOf`, `functionsIn`                                                                        | Use `FUNCTION_DESCRIPTORS`                                                                |
| `filterChoices`, `unknownPathIn`, `SchemaScope`, `ScopeSite`                                                                                        | Use `pathChoices(scope)` and `scopeFor`                                                   |
| `summarize`                                                                                                                                         | Use `previewExpression`                                                                   |
| `MappedColumn`, `allColumns`, `columnAtPosition`, `visibleColumns`                                                                                  | No replacement. Table column mapping is internal                                          |
| `uniqueAlias`, `importsOf`                                                                                                                          | Use `addImport` and `referencesOf`                                                        |
| `containerPointer`, `isDescendantOrSelf`, `mapRdtId`, `DEFAULT_FRAME`                                                                               | No replacement. Internal document model helpers                                           |
| `onOpenVersion` prop                                                                                                                                | Read versions with `ComponentLibrary.get(name, version)`                                  |
| `view`, `closeView`, `readOnlyJson`, `usedBy`, `noDependents`, `direct`, `through` in `messages.library`                                            | Remove them from your overrides                                                           |

The complete list with the reason for each is in `docs/development/api-audit-0.2.0.md` in the repository.

## Behavior changes

- The page number tool is labeled `Pg number`.
- The canvas frame has an accessible name through `aria-label`. It no longer has a `title`, so no tooltip shows over the page.
- A component name may contain letters, digits, underscore and hyphen. A dot is refused, and the message now says which characters are allowed.
- The designer shows themed tooltips instead of the browser's own.
