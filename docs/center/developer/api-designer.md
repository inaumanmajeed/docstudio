# docstudio/designer

The designer module contains the React `Designer` component, the headless editor and the helpers around them. It needs React 18 or later and `@dnd-kit/core` as peers.

```tsx
import { Designer, createEditor } from 'docstudio/designer';
```

## Areas

| Area                 | Main exports                                                                                                                                  |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Component            | `Designer` and its `DesignerProps` type, `DEFAULT_MESSAGES`                                                                                   |
| Headless editor      | `createEditor`, `applyPatch`, `applyOp`, `planCommand` and the `Command`, `Editor`, `EditorState` types                                       |
| Canvas               | `buildCanvasHtml`, `buildIndex`, geometry and frame helpers (`moveFrame`, `resizeFrame`, `snapMove`, `resolveDrop`)                           |
| Data and expressions | `createDataContext`, `scopeFor`, `pathChoices`, `previewExpression`, expression operations (`setPath`, `setFunction`, `addArg`, `wrapInCall`) |
| Library              | `createMemoryLibrary`, `libraryStore`, `planPublish`, `executePublish`, `findDependents`, `repin`, `upgradeAllToLatest`                       |
| Migration            | `prepareTemplate`, `isPending`                                                                                                                |

## Props that matter

`defaultTemplate` or `editor`, `sampleData`, `registry`, `formatters`, `dataSchema`, `onChange`, `onSampleDataChange`, `locks`, `messages`, `direction`, `readOnly`, `initialFit`, `library`, `catalog`, `migrations`, `mode`, `sampleProps`, `onPublish`, `onOpenVersion`. See the `DesignerProps` entry below and [Designer reference](article:ref-designer).

## Reference

The sections below are generated from the exported source.
