import { type DiagnosticCollector } from '../diagnostics.js';
import type { Limits } from '../limits.js';
export interface ScopeContext {
    readonly depth: number;
    readonly index: boolean;
    readonly rows: boolean;
    readonly props: boolean;
}
export interface ExpressionCheck {
    readonly limits: Limits;
    readonly collector: DiagnosticCollector;
    readonly knownFormatters: ReadonlySet<string> | undefined;
}
export declare function deeper(context: ScopeContext): ScopeContext;
export declare function checkExpression(check: ExpressionCheck, input: unknown, pointer: string, context: ScopeContext): void;
