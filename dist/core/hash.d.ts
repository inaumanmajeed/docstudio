import type { Diagnostic } from './diagnostics.js';
import { type Limits } from './limits.js';
export declare const HASH_PREFIX = "sha256:";
export type HashResult = {
    readonly ok: true;
    readonly hash: string;
} | {
    readonly ok: false;
    readonly diagnostics: readonly Diagnostic[];
};
export declare function hashValue(value: unknown, limits?: Limits): HashResult;
export declare function hashTemplate(value: unknown, limits?: Limits): string | undefined;
