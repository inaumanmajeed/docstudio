import { type Diagnostic, type Expr, type FormatterRegistry, type JsonValue, type Limits, type MissingPolicy, type Scope, type Value } from '../core/index.js';
export interface PreviewEnvironment {
    readonly policy: MissingPolicy;
    readonly formatters: FormatterRegistry;
}
export declare function previewEnvironment(document: JsonValue, formatters: FormatterRegistry | undefined): PreviewEnvironment;
export type PreviewPurpose = 'text' | 'condition' | 'value' | 'collection';
export interface PreviewOptions {
    readonly purpose: PreviewPurpose;
    readonly policy?: MissingPolicy;
    readonly placeholder?: string;
    readonly formatters?: FormatterRegistry;
    readonly limits?: Limits;
}
export type PreviewState = 'unavailable' | 'invalid' | 'ok' | 'failed';
export interface Preview {
    readonly state: PreviewState;
    readonly text: string;
    readonly valueType: string;
    readonly value: Value;
    readonly binding: string;
    readonly diagnostics: readonly Diagnostic[];
}
export declare function summarize(value: Value, limit?: number): string;
export declare function previewExpression(expr: Expr, scope: Scope | undefined, options: PreviewOptions): Preview;
