import { type Diagnostic } from '../diagnostics.js';
export interface LockSet {
    readonly patterns: readonly string[];
    isLocked(path: readonly string[]): boolean;
}
export declare const LOCK_PATTERN = "^[A-Za-z*][A-Za-z0-9_*-]{0,63}(\\.[A-Za-z0-9_*-]{1,64}){0,7}$";
export declare const EMPTY_LOCKS: LockSet;
export interface CompiledLocks {
    readonly locks: LockSet;
    readonly diagnostics: readonly Diagnostic[];
}
export declare function compileLocks(patterns: readonly string[] | undefined, basePath?: string): CompiledLocks;
