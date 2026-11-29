import { type Diagnostic } from '../diagnostics.js';
import type { JsonValue } from '../json.js';
import { type Limits } from '../limits.js';
import type { Expression } from './compiled.js';
import { type Value } from './equal.js';
export type { Value } from './equal.js';
export type Formatter = (value: JsonValue, options: readonly JsonValue[]) => string | undefined;
export type FormatterRegistry = ReadonlyMap<string, Formatter>;
export interface Scope {
    readonly root: JsonValue;
    readonly current: JsonValue;
    readonly parent?: Scope | undefined;
    readonly index?: number | undefined;
    readonly rows?: JsonValue[] | undefined;
    readonly props?: JsonValue | undefined;
}
export interface EvaluatorOptions {
    readonly limits?: Limits;
    readonly formatters?: FormatterRegistry;
}
export interface EvaluationResult {
    readonly value: Value;
    readonly diagnostics: readonly Diagnostic[];
}
export interface Evaluator {
    evaluate(expression: Expression, scope: Scope): EvaluationResult;
}
export declare function rootScope(data: JsonValue, props?: JsonValue): Scope;
export declare function isTruthy(value: Value): boolean;
export declare function createEvaluator(options?: EvaluatorOptions): Evaluator;
export declare function evaluateExpression(expression: Expression, scope: Scope, options?: EvaluatorOptions): EvaluationResult;
