import { type Diagnostic, type FormatterRegistry, type JsonValue, type Limits, type Registry, type Template } from '../core/index.js';
import { type Command } from './commands.js';
import { type NodeDefaults } from './factory.js';
import { type Patch } from './json-patch.js';
import { type NodeIndex } from './model.js';
export interface EditorOptions {
    readonly template: unknown;
    readonly registry?: Registry;
    readonly formatters?: FormatterRegistry;
    readonly limits?: Limits;
    readonly component?: boolean;
    readonly factories?: NodeDefaults;
    readonly maxHistory?: number;
    readonly maxOps?: number;
    readonly coalesceMs?: number;
    readonly now?: () => number;
}
export interface EditorState {
    readonly document: JsonValue;
    readonly template: Template | undefined;
    readonly valid: boolean;
    readonly diagnostics: readonly Diagnostic[];
    readonly index: NodeIndex;
    readonly selection: readonly string[];
    readonly canUndo: boolean;
    readonly canRedo: boolean;
    readonly dirty: boolean;
    readonly revision: number;
}
export interface ExecuteOptions {
    readonly coalesceKey?: string;
    readonly label?: string;
}
export type ExecuteResult = {
    readonly ok: true;
    readonly patch: Patch;
    readonly changed: boolean;
} | {
    readonly ok: false;
    readonly reason: string;
    readonly diagnostics: readonly Diagnostic[];
};
export interface Editor {
    readonly limits: Limits;
    readonly component: boolean;
    getState(): EditorState;
    subscribe(listener: (state: EditorState, patch: Patch) => void): () => void;
    execute(command: Command, options?: ExecuteOptions): ExecuteResult;
    undo(): boolean;
    redo(): boolean;
    select(ids: readonly string[]): void;
    markSaved(): void;
}
export declare const DEFAULT_MAX_HISTORY = 200;
export declare const DEFAULT_COALESCE_MS = 1000;
export declare function createEditor(options: EditorOptions): Editor;
