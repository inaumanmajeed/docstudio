# Designer (Phase 3)

Public from `docstudio/designer`: `Designer`, `createEditor`, `applyPatch`, `applyOp`, `buildCanvasHtml`, `DEFAULT_MESSAGES` and the types `Editor`, `EditorState`, `EditorOptions`, `Command`, `Patch`, `DesignerProps` and `Messages`. React and React DOM are optional peers; `@dnd-kit/core` 6.x is an optional peer. Decisions: ADR 0005 and 0020 to 0023.

## Host contract

```tsx
<Designer
  defaultTemplate={template}
  sampleData={data}
  registry={registry}
  formatters={formatters}
  direction="ltr"
  readOnly={false}
  onChange={(template, patch) => save(template)}
/>
```

`editor` may be passed instead of `defaultTemplate` to share one headless editor with the host. `locks` takes configuration paths shown read-only with the reason "Locked by configuration". `messages` overrides labels; layout and direction are supported for right-to-left, translations are supplied by the host. Persistence is the host's job.

## Headless editor

`createEditor({ template, registry?, formatters?, limits?, factories?, maxHistory?, maxOps?, coalesceMs? })` returns an `Editor` with `getState`, `subscribe`, `execute`, `undo`, `redo`, `select`, `markSaved` and a read-only `limits`. State is immutable; the document is a JSON value.

Commands: `insert`, `insertType`, `delete`, `duplicate`, `move` (also reorder), `set`, `wrap`, `unwrap`, `replaceDocument` and `batch`. Every command is planned as RFC 6902 patch operations with inverses, applied to a copy, and validated with `validateTemplate`. A command that would make the template invalid is refused with diagnostics and the state is unchanged.

| Limit                  | Value  | Where                                             |
| ---------------------- | ------ | ------------------------------------------------- |
| History depth          | 200    | `maxHistory`                                      |
| Operations per command | 50,000 | `maxOps`                                          |
| Template nodes         | 5,000  | `limits.maxTemplateNodes`, shared with the canvas |
| Coalescing window      | 500 ms | `coalesceMs`; same key and target only            |

The canvas compiles with the limits of the editor, so a host that raises `maxTemplateNodes` gets an editor and canvas that agree. Above the limit the editor reports `LIMIT_EXCEEDED`, the canvas shows no document and the page stays responsive.

## Canvas

The template is compiled with the sample data and rendered by `render` into a sandboxed `iframe` (`sandbox="allow-same-origin"`, a restrictive `csp`, no scripts, not in the tab order). The designer never produces document markup itself; a test fails if it imports another markup route. The overlay sits in the host document and is positioned from `getBoundingClientRect` of elements found through `data-ds-id`, so overlay rectangles match element geometry within one CSS pixel. Edits update `srcdoc` on the same frame without remounting it. While a drag is active the frame ignores pointer events so the host keeps receiving pointer movement.

Targets: `screen`, `print` and `pdf` page views. Zoom: 25% to 400% in the zoom list, 10% to 400% by wheel, with Fit width and Fit page.

## Fixed regions

Frames are in millimetres from the physical left and top (ADR 0004), also on right-to-left pages. Precision is 0.1 mm. Snapping tolerance is 6 screen pixels (about 1.6 mm at 100% zoom, finer when zoomed in) to region edges and centres and to sibling edges and centres, and every aligned edge or centre is shown as a red guide; hold Alt to disable snapping, press Escape to cancel a drag. Rotation snaps to 15 degrees (1 degree with Shift). A frame may overshoot its region by at most 5 mm. A whole drag is one undo step; arrow keys nudge (Shift for larger steps) and coalesce into one step.

## Keyboard

| Action                   | Keys                                                           |
| ------------------------ | -------------------------------------------------------------- |
| Undo, redo               | Ctrl or Cmd Z, Shift Z, Y                                      |
| Delete, duplicate        | Delete or Backspace, Ctrl or Cmd D                             |
| Insert from the toolbox  | Enter or Space on a toolbox item (inserts at the selection)    |
| Select a layer           | Enter or Space on a layer row                                  |
| Reorder, indent, outdent | Alt with Up, Down, Right, Left on a layer row                  |
| Nudge a frame            | Arrow keys on the focused frame                                |
| Resize a side panel      | Arrow keys on the separator, Shift for larger steps, Home, End |

Panel separators are direction aware: in right-to-left mode the arrow that moves the separator toward the screen edge grows the panel on that side.

## Accessibility

Controls have accessible names, regions are labelled, the tab strip, tree and toolbar use matching roles, focus is visible on every control, and undo, redo, insert, move, delete and refused drops are announced in a polite live region; drag announcements come from dnd-kit. The editor chrome defines no transitions or animations, and a reduced-motion rule disables any that a host stylesheet adds inside the editor. Automated checks run against Chromium's accessibility tree; they are not a full WCAG audit (see the Phase 3 report).

## Inspector, layers and JSON view

Property panels are generated from the template schema and the registry. Style fields are the schema's whitelisted style properties. Invalid values are refused with a message and never reach the template. The layer tree mirrors the template; hide and lock are editor-only. The JSON view applies an edit as one undoable `replaceDocument` patch only when the text is valid JSON and a valid template under the editor's limits. Diagnostics are mapped from their JSON Pointer to the nearest node and shown as badges on layers and in the problems panel.

## Not in this phase

Binding and sample data editors, repeater and table designers, calculation, condition and formatting editors (Phase 4); component library UI, composite authoring and the `slot` node in the toolbox (Phase 5); host integration examples and storage adapters (Phase 6); on-canvas text editing; collaborative editing.

## Measured budgets

Chromium, headless, one run on the development machine; the tests assert the budget, not the measurement.

| Template                | Load  | Command p95    | Selection      | Longest task   | Budget (load, p95, selection)             |
| ----------------------- | ----- | -------------- | -------------- | -------------- | ----------------------------------------- |
| 1,000 flat nodes        | 0.8 s | 36 ms          | 220 ms         | 557 ms         | 5 s, 150 ms, 1 s                          |
| 10,000 flat nodes       | 7.3 s | 221 ms         | 1.1 s          | 4.6 s          | 30 s, 1 s, 5 s                            |
| 10,000 at default limit | 5.8 s | not applicable | not applicable | not applicable | refused with `LIMIT_EXCEEDED`, responsive |

Size of `docstudio/designer` with React and dnd-kit external: see `scripts/size-budget.json` for the enforced budgets (387,500 bytes minified and 122,000 bytes gzip, ADR 0036 to 0042, 0049 and 0052); `pnpm run package:check` prints the current size.

## Data, expressions and tables (Phase 4)

Decisions: ADR 0024 to 0027. New props of `Designer`: `dataSchema`, `onSampleDataChange`, `formatterDescriptors` and `previewRows` (default 50). New exports of `docstudio/designer`: `createDataContext`, `scopeFor`, `pathChoices`, `capSample`, `previewExpression`, the expression operations (`setPath`, `setFunction`, `addArg`, `removeArg`, `wrapInCall`, `unwrapCall`, `setFallback`, `setOf`, `replaceAt`, `isValidExpression`), `FUNCTION_DESCRIPTORS`, `BUILTIN_FORMATTER_DESCRIPTORS`, and the formatting operations. `visibleColumns` was exported at that time and was removed from the public API in 0.2.0.

### Sample data and schema

Sample data is not part of the template. The host passes `sampleData` and receives edits through `onSampleDataChange`; the Data tab edits it as JSON within the editor limits and refuses non-JSON and over-limit data, and loads files up to 10 MB into the editor text. A host `dataSchema` wins over a schema inferred from the sample (first 1,000 items per array); a schema only adds warnings (`UNKNOWN_BINDING`, `BINDING_TYPE`) in the problems panel and on layers and never changes the rendered output. The canvas renders a copy of the sample in which every collection is capped at `previewRows` rows, with a visible note; previews, warnings and path suggestions use the full sample.

### Expression editor

Expressions are built structurally: fixed value, data path with optional fallback, or function call with arguments and, for `sum`, `avg`, `count`, `min` and `max`, a per item part. Path suggestions come from the schema at the scope of the node (current item, `$root`, `$parent` chain, `$item`, the `$as.name` of every enclosing repeater that has an item name, `$index`, `$count`, `$rows`). Every edit is validated by the expression parser before it is committed, and the preview (value, type, binding state under the active missing-data policy, diagnostics) runs through the core binder with the formatter registry the compiler would build from the template locale. There is no formula text.

### Content, conditions and styles

Text content is a list of literal and binding segments. Any node can have a condition (`when`); nodes hidden by their condition are marked in the layer tree and stay in the template. Conditional style rules offer only the schema style properties.

### Repeaters and tables

A repeater has its source, an item name (`as`, read inside as `$as.name`), children and an "Empty state" region that is its own layer and drop target with the enclosing scope. A table is edited as columns (header, width, alignment, cell content in the row scope, visibility condition, style), footer rows (text or calculation, spans never wider than the table, aggregates of a column) and options. Clicking a header or body cell on the canvas selects the column by position among the visible columns and draws an overlay on the header cell.

### Formatting

Any expression can be formatted as a date, number, currency, percent or yes/no value, or as a host formatter described by `formatterDescriptors`. Options are positional in the `format` call, validated by kind, bounds, choices and pattern, and previewed with the template locale. A formatter without a descriptor remains editable as a raw call.

### Limits

Sample data and expressions follow the core limits. Path suggestions are capped at 500. A page with a very large sample builds the JSON text of the whole sample for the Data tab. Suggestions inside a per item part use the item schema but have no row preview.

## Components and lifecycle (Phase 5)

Decisions: ADR 0028 to 0031. New props of `Designer`: `library`, `catalog`, `migrations`, `migration`, `mode`, `sampleProps`, `onPublish` and `onOpenVersion`. New exports of `docstudio/designer`: `createMemoryLibrary`, `libraryStore`, `bumpVersion`, `planPublish`, `executePublish`, `findDependents`, `referencesOf`, `repin`, `repinAll`, `addImport`, `previewRepin`, `pinStatuses`, `upgradeAllToLatest`, `libraryEntries`, `prepareTemplate`, `isPending`, `planInstance`, `propNames`, `slotNames`, `declaredSlots` and `COMPONENT_NODE_FACTORIES`.

### Library port

The host passes a `ComponentLibrary` with synchronous `list`, `get` and `publish`, backed by its own cache; persistence is the host's job. `createMemoryLibrary` is a reference implementation that stores deep frozen copies, refuses a second publish of a version and never changes or removes one. The canvas compiles with the library as the component store, so previews show expanded components.

### Instances and slots

The Library tab lists components with versions and a search. Inserting adds a pinned import with a unique alias and the instance as one undoable step. Properties are edited with the expression editor in the call scope; names are validated and prototype keys are refused. Every declared slot is its own layer region and drop target.

### Authoring mode

`mode: 'component'` (or the editor option `component`) edits a template as a reusable component: the `slot` node is offered, `$props` paths are suggested and previewed from `sampleProps`, and validation allows props and slots, which template mode refuses. The canvas previews the component through a synthetic host instance.

### Publishing and versions

The publish form checks the name, validity as a component, that every dependency is pinned and in the library, that the component would not depend on itself, and that the content changed, then shows the next version, previous version, hash and dependencies. Publishing stores the version with notes and a content hash, tells the host through `onPublish` and never changes an existing version. A published version can be viewed read only and handed to the host with `onOpenVersion`.

### Dependents, upgrade and rollback

"Used by" lists direct and transitive dependents from the library and the host `catalog`. Each pinned reference shows whether a newer version exists; an impact preview compiles the document before and after a re-pin and lists the new and resolved problems; upgrade, rollback, moving all pins of a component and upgrade all are single undoable steps that rewrite only the named reference. A major publish shows how many things use the previous version.

### Migrations

`prepareTemplate(input, registry)` runs the host migration registry; the designer shows the steps and diagnostics, keeps the template read only until the author accepts the migrated document (one undoable step) or keeps the original, and reports gaps, newer majors and failed migrations without crashing. The migrated document is never saved by the designer.

### Limits

The library view is synchronous, so large libraries must be preloaded. Dependents scans are bounded (200,000 visited values per document, 10,000 library visits per publish check). The canvas wrapper passes only top level text, number, boolean and null sample props to the preview instance.

## Interface and workspace (current)

The designer shell has a toolbar, a left panel (toolbox with Content, Layout and Data accordions, and the layers tree), the canvas with millimetre rulers, and a right panel with Inspector, Data, Library (when a library is provided), JSON and Problems tabs. The inspector groups settings in accordions: Content, Properties, Layout, Style and Logic. Header, Body and Footer labels in the layers tree are insertion and drop targets. The `initialFit` prop (`'width'` or `'page'`) opens the document fitted and refits on resize until the user chooses a zoom. Below 900 px the panels become drawers. Details: the documentation center (`/docs` in the example host), UI Architecture section.
