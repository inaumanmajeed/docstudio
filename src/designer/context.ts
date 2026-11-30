import { createContext, useContext, useSyncExternalStore } from 'react';
import type {
  Diagnostic,
  FormatterRegistry,
  JsonValue,
  MigrationRegistry,
  Registry,
  Template,
} from '../core/index.js';
import type { DataContext, Truncation } from './data-context.js';
import type { ComponentLibrary } from './library.js';
import type { MigrationOutcome } from './migration.js';
import type { Catalog } from './references.js';
import type { FormatterDescriptor } from './descriptors.js';
import type { RenderTarget } from '../render/index.js';
import type { Editor, EditorState } from './editor.js';
import type { NodeDefaults } from './factory.js';
import type { Dragged, DropTarget } from './geometry.js';
import type { Messages } from './messages.js';

export interface ColumnSelection {
  readonly tableId: string;
  readonly columnId: string;
}

export interface CanvasApi {
  resolveAt(clientX: number, clientY: number, dragged: Dragged): DropTarget;
  fit(mode: 'width' | 'page'): void;
}

export interface DesignerContextValue {
  readonly editor: Editor;
  readonly messages: Messages;
  readonly registry: Registry;
  readonly formatters: FormatterRegistry | undefined;
  readonly factories: NodeDefaults;
  readonly data: DataContext;
  readonly migration: MigrationOutcome | undefined;
  readonly migrationPending: boolean;
  readonly migrationKept: boolean;
  readonly acceptMigration: () => void;
  readonly keepOriginal: () => void;
  readonly previewTemplate: Template | undefined;
  readonly library: ComponentLibrary | undefined;
  readonly catalog: Catalog | undefined;
  readonly migrations: MigrationRegistry | undefined;
  readonly mode: 'template' | 'component';
  readonly sampleProps: JsonValue | undefined;
  readonly columnSelection: ColumnSelection | undefined;
  readonly selectColumn: (selection: ColumnSelection | undefined) => void;
  readonly selectCell: (tableId: string, position: number) => void;
  readonly setSampleData: (value: unknown) => void;
  readonly canvasData: JsonValue;
  readonly truncations: readonly Truncation[];
  readonly previewRows: number;
  readonly themes: readonly string[];
  readonly bindingDiagnostics: readonly Diagnostic[];
  readonly formatterDescriptors: readonly FormatterDescriptor[];
  readonly readOnly: boolean;
  readonly target: RenderTarget;
  readonly setTarget: (target: RenderTarget) => void;
  readonly zoom: number;
  readonly setZoom: (zoom: number) => void;
  readonly locks: { readonly isLocked: (path: readonly string[]) => boolean };
  readonly hiddenIds: ReadonlySet<string>;
  readonly announce: (message: string) => void;
  readonly closeDrawers: () => void;
  readonly targetRegion: 'header' | 'body' | 'footer' | undefined;
  readonly setTargetRegion: (region: 'header' | 'body' | 'footer' | undefined) => void;
  readonly initialFit: 'width' | 'page' | undefined;
  readonly canvasApi: { current: CanvasApi | undefined };
  readonly dragging: boolean;
  readonly drop: DropTarget | undefined;
  readonly layerDrop:
    { readonly id: string; readonly zone: 'before' | 'inside' | 'after' } | undefined;
  readonly compileDiagnostics: readonly Diagnostic[];
  readonly setCompileDiagnostics: (diagnostics: readonly Diagnostic[]) => void;
}

export const DesignerContext = createContext<DesignerContextValue | undefined>(undefined);

export function useDesigner(): DesignerContextValue {
  const value = useContext(DesignerContext);
  if (value === undefined) throw new Error('Designer components must be used inside Designer');
  return value;
}

export function useEditorState(editor: Editor): EditorState {
  return useSyncExternalStore(
    (listener) => editor.subscribe(listener),
    () => editor.getState(),
    () => editor.getState(),
  );
}
