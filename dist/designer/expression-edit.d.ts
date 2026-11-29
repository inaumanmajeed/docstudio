import { type CallExpr, type Expr, type FunctionName } from '../core/index.js';
export type ExprStep = number | 'of' | 'fallback';
export type ExprAt = readonly ExprStep[];
export type ExprKind = 'literal' | 'path' | 'call';
export type EditResult = {
    readonly ok: true;
    readonly value: Expr;
} | {
    readonly ok: false;
    readonly reason: string;
};
export declare function kindOf(expr: Expr | undefined): ExprKind;
export declare function isValidExpression(expr: unknown): boolean;
export declare function exprAt(expr: Expr, at: ExprAt): Expr | undefined;
export declare function defaultCall(fn: FunctionName): CallExpr;
export declare function replaceAt(expr: Expr, at: ExprAt, value: Expr): EditResult;
export declare function setLiteral(expr: Expr, at: ExprAt, value: null | boolean | number | string): EditResult;
export declare function setPath(expr: Expr, at: ExprAt, path: string): EditResult;
export declare function setFunction(expr: Expr, at: ExprAt, fn: string): EditResult;
export declare function addArg(expr: Expr, at: ExprAt): EditResult;
export declare function removeArg(expr: Expr, at: ExprAt, index: number): EditResult;
export declare function wrapInCall(expr: Expr, at: ExprAt, fn: string): EditResult;
export declare function unwrapCall(expr: Expr, at: ExprAt): EditResult;
export declare function setFallback(expr: Expr, at: ExprAt, fallback: Expr | undefined): EditResult;
export declare function setOf(expr: Expr, at: ExprAt, of: Expr | undefined): EditResult;
export declare function describeAt(expr: Expr, at: ExprAt): string;
export declare function isExpr(value: unknown): value is Expr;
