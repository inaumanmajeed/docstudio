import { type Diagnostic } from '../diagnostics.js';
import { type Limits } from '../limits.js';
import type { Expression } from './compiled.js';
export interface ParseOptions {
    readonly limits?: Limits;
    readonly basePath?: string;
}
export interface ParseResult {
    readonly expression: Expression | undefined;
    readonly diagnostics: readonly Diagnostic[];
}
export declare function parseExpression(input: unknown, options?: ParseOptions): ParseResult;
