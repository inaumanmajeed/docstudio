import type { Expr } from '../core/index.js';
import type { FormatOption, FormatterDescriptor } from './descriptors.js';
export interface FormatCall {
    readonly name: string;
    readonly value: Expr;
    readonly options: readonly Expr[];
}
export type FormatResult = {
    readonly ok: true;
    readonly value: Expr;
} | {
    readonly ok: false;
    readonly reason: string;
};
export declare function parseFormatCall(expr: Expr): FormatCall | undefined;
export declare function applyFormat(value: Expr, descriptor: FormatterDescriptor): FormatResult;
export declare function changeFormatter(call: FormatCall, descriptor: FormatterDescriptor): FormatResult;
export declare function removeFormat(call: FormatCall): Expr;
export declare function validateOption(option: FormatOption, value: Expr): string | undefined;
export declare function setFormatOption(call: FormatCall, descriptor: FormatterDescriptor, key: string, value: Expr | undefined): FormatResult;
export declare function optionValue(call: FormatCall, index: number): Expr | undefined;
