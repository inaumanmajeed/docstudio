import { type FunctionName } from '../core/index.js';
export type FunctionGroup = 'arithmetic' | 'comparison' | 'logic' | 'presence' | 'text' | 'aggregate' | 'format';
export interface FunctionDescriptor {
    readonly group: FunctionGroup;
    readonly label: string;
    readonly help: string;
}
export declare const FUNCTION_GROUPS: readonly FunctionGroup[];
export declare const FUNCTION_DESCRIPTORS: Readonly<Record<FunctionName, FunctionDescriptor>>;
export declare const OF_FUNCTIONS: ReadonlySet<string>;
export declare function arityOf(name: string): {
    readonly min: number;
    readonly max: number;
};
export declare function functionsIn(group: FunctionGroup): readonly FunctionName[];
export type OptionKind = 'select' | 'text' | 'integer';
export interface FormatOption {
    readonly key: string;
    readonly label: string;
    readonly kind: OptionKind;
    readonly options?: readonly string[];
    readonly min?: number;
    readonly max?: number;
    readonly required: boolean;
    readonly pattern?: string;
    readonly fallback?: string | number;
}
export type FormatValueKind = 'date' | 'number' | 'boolean';
export interface FormatterDescriptor {
    readonly name: string;
    readonly label: string;
    readonly valueKind: FormatValueKind;
    readonly options: readonly FormatOption[];
}
export declare const BUILTIN_FORMATTER_DESCRIPTORS: readonly FormatterDescriptor[];
export declare function describeFormatter(name: string, extra?: readonly FormatterDescriptor[]): FormatterDescriptor | undefined;
