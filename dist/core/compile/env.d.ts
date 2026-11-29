import type { Binder } from '../binding/binder.js';
import { type StyleResolver } from '../config/styles.js';
import type { ConfigScope } from '../config/types.js';
import { type Diagnostic, type DiagnosticCollector } from '../diagnostics.js';
import type { Expression } from '../expr/compiled.js';
import type { Limits } from '../limits.js';
export interface Env {
    readonly binder: Binder;
    readonly limits: Limits;
    report(code: Diagnostic['code'], severity: Diagnostic['severity'], message: string, path: string): void;
    forward(diagnostics: readonly Diagnostic[]): void;
    expression(input: unknown, pointer: string): Expression;
    spend(units: number, pointer: string): boolean;
    resolverFor(config: ConfigScope): StyleResolver;
}
export declare function createEnv(binder: Binder, limits: Limits, collector: DiagnosticCollector): Env;
