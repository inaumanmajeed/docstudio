import type { Expression } from '../expr/compiled.js';
import { type FormatterRegistry, type Scope, type Value } from '../expr/evaluate.js';
import { type Limits } from '../limits.js';
import type { BinderReport, CollectionResult, MissingPolicy, TextResult } from './types.js';
export interface BinderOptions {
    readonly policy?: MissingPolicy;
    readonly placeholder?: string;
    readonly limits?: Limits;
    readonly formatters?: FormatterRegistry;
    readonly trace?: boolean;
}
export interface Binder {
    bindText(expression: Expression, scope: Scope, policy?: MissingPolicy): TextResult;
    bindSegments(segments: readonly Expression[], scope: Scope, policy?: MissingPolicy): TextResult;
    bindCollection(expression: Expression, scope: Scope, policy?: MissingPolicy): CollectionResult;
    condition(expression: Expression, scope: Scope): boolean;
    value(expression: Expression, scope: Scope): Value;
    report(): BinderReport;
}
export declare const DEFAULT_PLACEHOLDER = "-";
export declare function createBinder(options?: BinderOptions): Binder;
