import { type JsonObject, type JsonValue } from '../core/index.js';
import type { ComponentLibrary } from './library.js';
import { type NodeIndex } from './model.js';
export declare function propNames(template: JsonValue): readonly string[];
export declare function slotNames(template: JsonValue): readonly string[];
export declare function declaredSlots(library: ComponentLibrary | undefined, ref: unknown): readonly string[];
export interface InstancePlan {
    readonly document: JsonValue;
    readonly node: JsonObject;
}
export declare function planInstance(document: JsonValue, index: NodeIndex, ref: string, props?: readonly string[]): InstancePlan;
export declare function importsOf(document: JsonValue): JsonValue[];
