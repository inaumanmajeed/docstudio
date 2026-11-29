import { useSyncExternalStore } from 'react';
import type { Editor } from 'docstudio/designer';

export function useEditorState(editor: Editor): ReturnType<Editor['getState']> {
  return useSyncExternalStore(
    (listener) => editor.subscribe(listener),
    () => editor.getState(),
  );
}
