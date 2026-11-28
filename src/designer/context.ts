import { createContext, useContext, useSyncExternalStore } from 'react';
import type { Diagnostic, FormatterRegistry, Registry } from '../core/index.js';
import type { RenderTarget } from '../render/index.js';
import type { Editor, EditorState } from './editor.js';
import type { NodeDefaults } from './factory.js';
import type { Dragged, DropTarget } from './geometry.js';
import type { Messages } from './messages.js';

export interface CanvasApi {
  resolveAt(clientX: number, clientY: number, dragged: Dragged): DropTarget;
}

export interface DesignerContextValue {
  readonly editor: Editor;
  readonly messages: Messages;
  readonly registry: Registry;
  readonly formatters: FormatterRegistry | undefined;
  readonly factories: NodeDefaults;
  readonly sampleData: unknown;
  readonly readOnly: boolean;
  readonly target: RenderTarget;
  readonly setTarget: (target: RenderTarget) => void;
  readonly zoom: number;
  readonly setZoom: (zoom: number) => void;
  readonly locks: { readonly isLocked: (path: readonly string[]) => boolean };
  readonly hiddenIds: ReadonlySet<string>;
  readonly announce: (message: string) => void;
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
