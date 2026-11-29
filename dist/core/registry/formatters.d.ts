import { type Diagnostic } from '../diagnostics.js';
import type { Formatter } from '../expr/evaluate.js';
export type FormatterMap = Map<string, Formatter>;
export interface FormatterOptions {
    readonly locale: string;
}
export declare function createFormatterRegistry(options: FormatterOptions): FormatterMap;
export declare function registerFormatter(registry: FormatterMap, name: string, formatter: Formatter): Diagnostic | undefined;
