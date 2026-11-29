import type { JsonObject } from '../core/index.js';
import type { NodeIndex } from './model.js';
export type NodeDefaults = Readonly<Record<string, () => JsonObject>>;
export declare const DEFAULT_NODE_FACTORIES: NodeDefaults;
export declare const COMPONENT_NODE_FACTORIES: NodeDefaults;
export declare const DEFAULT_FRAME: {
    readonly x: 10;
    readonly y: 10;
    readonly w: 50;
    readonly h: 12;
};
export declare function uniqueId(index: NodeIndex, base: string, taken: ReadonlySet<string>): string;
