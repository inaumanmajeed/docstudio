import { type JsonValue } from '../core/index.js';
export type PatchOp = {
    readonly op: 'add';
    readonly path: string;
    readonly value: JsonValue;
} | {
    readonly op: 'remove';
    readonly path: string;
} | {
    readonly op: 'replace';
    readonly path: string;
    readonly value: JsonValue;
};
export type Patch = readonly PatchOp[];
export type ApplyResult = {
    readonly ok: true;
    readonly doc: JsonValue;
    readonly inverse: PatchOp;
} | {
    readonly ok: false;
    readonly reason: string;
};
export type PatchResult = {
    readonly ok: true;
    readonly doc: JsonValue;
    readonly inverse: Patch;
} | {
    readonly ok: false;
    readonly reason: string;
};
export declare function applyOp(doc: JsonValue, op: PatchOp): ApplyResult;
export declare function applyPatch(doc: JsonValue, patch: Patch): PatchResult;
