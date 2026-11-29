import { isFunctionName, parseExpression, } from '../core/index.js';
import { arityOf, OF_FUNCTIONS } from './descriptors.js';
function asCall(expr) {
    return typeof expr === 'object' && expr !== null && 'fn' in expr ? expr : undefined;
}
function asPath(expr) {
    return typeof expr === 'object' && expr !== null && 'path' in expr ? expr : undefined;
}
export function kindOf(expr) {
    if (asCall(expr) !== undefined)
        return 'call';
    if (asPath(expr) !== undefined)
        return 'path';
    return 'literal';
}
export function isValidExpression(expr) {
    const parsed = parseExpression(expr);
    return parsed.expression !== undefined && parsed.diagnostics.length === 0;
}
export function exprAt(expr, at) {
    let current = expr;
    for (const step of at) {
        if (current === undefined)
            return undefined;
        if (typeof step === 'number')
            current = asCall(current)?.args[step];
        else if (step === 'of')
            current = asCall(current)?.of;
        else
            current = asPath(current)?.fallback;
    }
    return current;
}
function rebuild(expr, at, depth, value) {
    if (depth === at.length)
        return value;
    const step = at[depth];
    if (step === undefined)
        return undefined;
    if (typeof step === 'number') {
        const call = asCall(expr);
        const child = call?.args[step];
        if (call === undefined || child === undefined)
            return undefined;
        const next = rebuild(child, at, depth + 1, value);
        if (next === undefined)
            return undefined;
        const args = call.args.slice();
        args[step] = next;
        return { ...call, args };
    }
    if (step === 'of') {
        const call = asCall(expr);
        if (call === undefined)
            return undefined;
        const child = call.of;
        if (depth + 1 === at.length) {
            if (value === undefined) {
                return { fn: call.fn, args: call.args };
            }
            return { ...call, of: value };
        }
        if (child === undefined)
            return undefined;
        const next = rebuild(child, at, depth + 1, value);
        return next === undefined ? undefined : { ...call, of: next };
    }
    const path = asPath(expr);
    if (path === undefined)
        return undefined;
    if (depth + 1 === at.length) {
        if (value === undefined) {
            return { path: path.path };
        }
        return { ...path, fallback: value };
    }
    const child = path.fallback;
    if (child === undefined)
        return undefined;
    const next = rebuild(child, at, depth + 1, value);
    return next === undefined ? undefined : { ...path, fallback: next };
}
function commit(expr, at, value) {
    const next = rebuild(expr, at, 0, value);
    if (next === undefined)
        return { ok: false, reason: 'that part of the expression does not exist' };
    if (!isValidExpression(next))
        return { ok: false, reason: 'the result is not a valid expression' };
    return { ok: true, value: next };
}
export function defaultCall(fn) {
    const { min } = arityOf(fn);
    if (fn === 'format')
        return { fn, args: ['number', null] };
    return { fn, args: Array.from({ length: min }, () => null) };
}
export function replaceAt(expr, at, value) {
    return commit(expr, at, value);
}
export function setLiteral(expr, at, value) {
    return commit(expr, at, value);
}
export function setPath(expr, at, path) {
    const existing = asPath(exprAt(expr, at));
    const next = existing?.fallback === undefined ? { path } : { path, fallback: existing.fallback };
    return commit(expr, at, next);
}
export function setFunction(expr, at, fn) {
    if (!isFunctionName(fn))
        return { ok: false, reason: `${fn} is not a function` };
    const existing = asCall(exprAt(expr, at));
    const { min, max } = arityOf(fn);
    const kept = existing === undefined ? [] : existing.args.slice(0, max);
    const base = defaultCall(fn);
    const args = [...kept];
    while (args.length < min)
        args.push(base.args[args.length] ?? null);
    const withOf = existing?.of !== undefined && OF_FUNCTIONS.has(fn)
        ? { fn, args, of: existing.of }
        : { fn, args };
    return commit(expr, at, withOf);
}
export function addArg(expr, at) {
    const call = asCall(exprAt(expr, at));
    if (call === undefined)
        return { ok: false, reason: 'not a function call' };
    if (call.args.length >= arityOf(call.fn).max) {
        return {
            ok: false,
            reason: `${call.fn} takes at most ${String(arityOf(call.fn).max)} arguments`,
        };
    }
    return commit(expr, at, { ...call, args: [...call.args, null] });
}
export function removeArg(expr, at, index) {
    const call = asCall(exprAt(expr, at));
    if (call === undefined)
        return { ok: false, reason: 'not a function call' };
    if (call.args.length <= arityOf(call.fn).min) {
        return {
            ok: false,
            reason: `${call.fn} needs at least ${String(arityOf(call.fn).min)} arguments`,
        };
    }
    if (index < 0 || index >= call.args.length)
        return { ok: false, reason: 'no such argument' };
    return commit(expr, at, { ...call, args: call.args.filter((_, i) => i !== index) });
}
export function wrapInCall(expr, at, fn) {
    if (!isFunctionName(fn))
        return { ok: false, reason: `${fn} is not a function` };
    const inner = exprAt(expr, at);
    if (inner === undefined)
        return { ok: false, reason: 'that part of the expression does not exist' };
    const base = defaultCall(fn);
    const args = [inner, ...base.args.slice(1)];
    return commit(expr, at, { fn, args });
}
export function unwrapCall(expr, at) {
    const call = asCall(exprAt(expr, at));
    const first = call?.args[0];
    if (call === undefined || first === undefined)
        return { ok: false, reason: 'not a function call' };
    return commit(expr, at, first);
}
export function setFallback(expr, at, fallback) {
    const path = asPath(exprAt(expr, at));
    if (path === undefined)
        return { ok: false, reason: 'only a path can have a fallback' };
    return commit(expr, [...at, 'fallback'], fallback);
}
export function setOf(expr, at, of) {
    const call = asCall(exprAt(expr, at));
    if (call === undefined)
        return { ok: false, reason: 'not a function call' };
    if (!OF_FUNCTIONS.has(call.fn))
        return { ok: false, reason: `${call.fn} has no per item part` };
    return commit(expr, [...at, 'of'], of);
}
export function describeAt(expr, at) {
    const value = exprAt(expr, at);
    const call = asCall(value);
    if (call !== undefined)
        return call.fn;
    const path = asPath(value);
    if (path !== undefined)
        return path.path;
    return JSON.stringify(value);
}
export function isExpr(value) {
    if (value === null || ['boolean', 'number', 'string'].includes(typeof value))
        return true;
    if (typeof value !== 'object' || Array.isArray(value))
        return false;
    return (typeof Reflect.get(value, 'path') === 'string' || typeof Reflect.get(value, 'fn') === 'string');
}
