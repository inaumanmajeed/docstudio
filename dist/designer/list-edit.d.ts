import type { Expr, JsonObject, JsonValue } from '../core/index.js';
export interface StyleWhenEntry {
    readonly when: Expr;
    readonly style: JsonObject;
}
export declare function insertItem<T>(items: readonly T[], item: T, index?: number): T[];
export declare function removeItem<T>(items: readonly T[], index: number): T[];
export declare function replaceItem<T>(items: readonly T[], index: number, item: T): T[];
export declare function moveItem<T>(items: readonly T[], from: number, to: number): T[];
export declare function setStyleProperty(style: JsonObject, key: string, value: JsonValue | undefined): JsonObject;
export declare function summarizeSegment(segment: Expr | undefined, describe: (name: string) => string): string;
