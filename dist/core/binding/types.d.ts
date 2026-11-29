import type { Diagnostic } from '../diagnostics.js';
import type { JsonValue } from '../json.js';
export type MissingPolicy = 'blank' | 'placeholder' | 'warn' | 'error';
export type BindingState = 'present' | 'empty' | 'missing' | 'null' | 'wrongType';
export type ValueType = 'undefined' | 'null' | 'string' | 'number' | 'boolean' | 'array' | 'object';
export type BindingOutcome = 'value' | 'empty' | 'blank' | 'placeholder' | 'warned' | 'failed';
export interface TraceEntry {
    readonly pointer: string;
    readonly label: string;
    readonly kind: 'literal' | 'path' | 'call';
    readonly valueType: ValueType;
    readonly state: BindingState;
    readonly usedFallback: boolean;
    readonly outcome: BindingOutcome;
    readonly preview: string;
}
export interface TextResult {
    readonly text: string;
    readonly state: BindingState;
    readonly failed: boolean;
}
export interface CollectionResult {
    readonly items: JsonValue[];
    readonly state: BindingState;
    readonly failed: boolean;
}
export interface BinderReport {
    readonly diagnostics: readonly Diagnostic[];
    readonly trace: readonly TraceEntry[];
    readonly traceTruncated: boolean;
}
