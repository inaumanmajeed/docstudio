import { type JsonObject, type JsonValue } from '../core/index.js';
import { type NodeDefaults } from './factory.js';
import { type PatchOp } from './json-patch.js';
import { type ContainerRef } from './model.js';
export type SetTarget = {
    readonly kind: 'template';
} | {
    readonly kind: 'node';
    readonly id: string;
};
export type Command = {
    readonly kind: 'insert';
    readonly container: ContainerRef;
    readonly index?: number;
    readonly node: JsonObject;
} | {
    readonly kind: 'insertType';
    readonly container: ContainerRef;
    readonly index?: number;
    readonly type: string;
} | {
    readonly kind: 'delete';
    readonly ids: readonly string[];
} | {
    readonly kind: 'duplicate';
    readonly id: string;
} | {
    readonly kind: 'move';
    readonly id: string;
    readonly container: ContainerRef;
    readonly index: number;
} | {
    readonly kind: 'set';
    readonly target: SetTarget;
    readonly path: readonly string[];
    readonly value: JsonValue | undefined;
} | {
    readonly kind: 'wrap';
    readonly ids: readonly string[];
    readonly type: string;
} | {
    readonly kind: 'unwrap';
    readonly id: string;
} | {
    readonly kind: 'replaceDocument';
    readonly document: JsonValue;
} | {
    readonly kind: 'batch';
    readonly commands: readonly Command[];
    readonly label?: string;
};
export type Plan = {
    readonly ok: true;
    readonly ops: readonly PatchOp[];
    readonly selection: readonly string[] | undefined;
} | {
    readonly ok: false;
    readonly reason: string;
};
export interface PlanContext {
    readonly factories?: NodeDefaults;
    readonly maxOps?: number;
}
export declare const DEFAULT_MAX_OPS = 50000;
export declare function planCommand(doc: JsonValue, command: Command, context?: PlanContext): Plan;
