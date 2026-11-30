import type { JsonValue } from '../core/index.js';
export interface DocumentPayload {
    readonly template: JsonValue;
    readonly data: JsonValue;
}
export type ActionOption = boolean | {
    readonly label?: string;
};
export interface DesignerActions {
    readonly view?: ActionOption;
    readonly print?: ActionOption;
    readonly submit?: ActionOption;
}
export interface ActionHandlers {
    readonly actions?: DesignerActions;
    readonly onView?: (payload: DocumentPayload) => void;
    readonly onPrint?: (payload: DocumentPayload) => void;
    readonly onSubmit?: (payload: DocumentPayload) => void | Promise<void>;
}
export type ActionName = 'view' | 'print' | 'submit';
export interface ResolvedAction {
    readonly name: ActionName;
    readonly label: string | undefined;
}
export declare function resolveActions(handlers: ActionHandlers, componentMode: boolean): readonly ResolvedAction[];
