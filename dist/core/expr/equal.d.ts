import type { JsonValue } from '../json.js';
export type Value = JsonValue | undefined;
export declare function deepEqual(left: Value, right: Value): boolean;
export declare function roundHalfAwayFromZeroExact(value: number, digits: number): number;
export declare function roundHalfAwayFromZero(value: number, digits: number): number;
