import type { JsonValue } from '../json.js';
import type { Scope } from '../expr/evaluate.js';
export declare function enterItem(parent: Scope, item: JsonValue, index: number, rows: JsonValue[]): Scope;
export declare function enterProps(scope: Scope, props: JsonValue): Scope;
export interface ItemCursor {
    at(index: number): Scope;
}
export declare function createItemCursor(parent: Scope, rows: JsonValue[]): ItemCursor;
