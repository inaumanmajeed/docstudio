import { createContext, useContext, useSyncExternalStore } from 'react';
export const DesignerContext = createContext(undefined);
export function useDesigner() {
    const value = useContext(DesignerContext);
    if (value === undefined)
        throw new Error('Designer components must be used inside Designer');
    return value;
}
export function useEditorState(editor) {
    return useSyncExternalStore((listener) => editor.subscribe(listener), () => editor.getState(), () => editor.getState());
}
