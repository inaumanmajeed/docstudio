import { type Diagnostic } from './diagnostics.js';
export interface Limits {
    readonly maxJsonDepth: number;
    readonly maxJsonNodes: number;
    readonly maxJsonChars: number;
    readonly maxStringLength: number;
    readonly maxArrayLength: number;
    readonly maxObjectKeys: number;
    readonly maxTemplateNodes: number;
    readonly maxExpressionDepth: number;
    readonly maxExpressionNodes: number;
    readonly maxEvaluationSteps: number;
    readonly maxRepeaterRows: number;
    readonly maxCompositeDepth: number;
    readonly maxDiagnostics: number;
    readonly maxTraceEntries: number;
}
export type LimitName = keyof Limits;
export declare const DEFAULT_LIMITS: Limits;
export declare const LIMIT_CEILINGS: Limits;
export interface NormalizedLimits {
    readonly limits: Limits;
    readonly diagnostics: readonly Diagnostic[];
}
export declare const LIMIT_NAMES: readonly LimitName[];
export declare function normalizeLimits(overrides?: unknown): NormalizedLimits;
