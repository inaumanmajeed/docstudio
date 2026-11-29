import { createCollector, createDiagnostic, } from '../diagnostics.js';
import { DEFAULT_LIMITS } from '../limits.js';
import { deepEqual, roundHalfAwayFromZero } from './equal.js';
const NO_DIAGNOSTICS = Object.freeze([]);
const NO_FORMATTERS = new Map();
const DECIMAL = /^\s*-?\d+(\.\d+)?\s*$/;
class EvalState {
    limits;
    formatters;
    steps = 0;
    aborted = false;
    collector = undefined;
    constructor(limits, formatters) {
        this.limits = limits;
        this.formatters = formatters;
    }
    reset() {
        this.steps = 0;
        this.aborted = false;
        this.collector = undefined;
    }
    report(code, severity, message, pointer) {
        this.collector ??= createCollector(this.limits.maxDiagnostics);
        this.collector.add(createDiagnostic(code, severity, message, pointer));
    }
}
export function rootScope(data, props) {
    return { root: data, current: data, props };
}
export function isTruthy(value) {
    if (value === undefined || value === null || value === false || value === 0 || value === '') {
        return false;
    }
    return !Array.isArray(value) || value.length > 0;
}
function isEmpty(value) {
    if (value === undefined || value === null || value === '')
        return true;
    if (Array.isArray(value))
        return value.length === 0;
    if (typeof value === 'object') {
        for (const key in value)
            if (Object.hasOwn(value, key))
                return false;
        return true;
    }
    return false;
}
function lookup(start, segments) {
    let node = start;
    for (const segment of segments) {
        if (node === undefined || node === null)
            return undefined;
        if (Array.isArray(node)) {
            if (segment.index < 0)
                return undefined;
            node = node[segment.index];
        }
        else if (typeof node === 'object') {
            node = Object.hasOwn(node, segment.key) ? node[segment.key] : undefined;
        }
        else {
            return undefined;
        }
    }
    return node;
}
function evaluatePath(state, node, scope) {
    let target = scope;
    for (let i = 0; i < node.parents && target !== undefined; i += 1)
        target = target.parent;
    let found;
    if (target !== undefined) {
        switch (node.base) {
            case 'index':
                found = target.index;
                break;
            case 'rows':
                found = target.rows;
                break;
            case 'count':
                found = target.rows?.length;
                break;
            case 'root':
                found = lookup(target.root, node.segments);
                break;
            case 'props':
                found = lookup(target.props, node.segments);
                break;
            case 'current':
                found = lookup(target.current, node.segments);
                break;
        }
    }
    return found === undefined && node.fallback !== undefined
        ? evaluate(state, node.fallback, scope)
        : found;
}
function numberOf(state, value, node) {
    if (value === undefined || value === null)
        return undefined;
    if (typeof value === 'number')
        return value;
    state.report('TYPE_ERROR', 'warning', `${node.fn} expects numbers`, node.pointer);
    return undefined;
}
function finite(state, value, node) {
    if (Number.isFinite(value))
        return value;
    state.report('NON_FINITE', 'warning', `${node.fn} produced a non-finite result`, node.pointer);
    return undefined;
}
function listOf(state, value, node) {
    if (value === undefined || value === null)
        return undefined;
    if (!Array.isArray(value)) {
        state.report('TYPE_ERROR', 'warning', `${node.fn} expects an array`, node.pointer);
        return undefined;
    }
    if (value.length > state.limits.maxArrayLength) {
        state.report('LIMIT_EXCEEDED', 'error', `${node.fn} array is too long`, node.pointer);
        return undefined;
    }
    return value;
}
function argument(state, node, position, scope) {
    const arg = node.args[position];
    return arg === undefined ? undefined : evaluate(state, arg, scope);
}
function childScope(parent, rows) {
    return {
        root: parent.root,
        current: null,
        parent,
        index: 0,
        rows,
        props: parent.props,
    };
}
function aggregate(state, node, scope) {
    const list = listOf(state, argument(state, node, 0, scope), node);
    if (list === undefined)
        return undefined;
    const child = node.of === undefined ? undefined : childScope(scope, list);
    let total = 0;
    let counted = 0;
    let matches = 0;
    let extreme;
    for (let i = 0; i < list.length; i += 1) {
        if (state.aborted)
            return undefined;
        const item = list[i] ?? null;
        let value = item;
        if (node.of !== undefined && child !== undefined) {
            child.current = item;
            child.index = i;
            value = evaluate(state, node.of, child);
        }
        if (node.fn === 'count') {
            if (node.of === undefined || isTruthy(value))
                matches += 1;
            continue;
        }
        if (node.fn === 'min' || node.fn === 'max') {
            if (typeof value === 'number') {
                if (extreme === undefined)
                    extreme = value;
                else
                    extreme = node.fn === 'min' ? Math.min(extreme, value) : Math.max(extreme, value);
            }
            continue;
        }
        if (value === undefined || value === null)
            continue;
        if (typeof value !== 'number') {
            state.report('TYPE_ERROR', 'warning', `${node.fn} skipped a non-number item`, node.pointer);
            continue;
        }
        total += value;
        counted += 1;
    }
    if (node.fn === 'count')
        return matches;
    if (node.fn === 'min' || node.fn === 'max')
        return extreme;
    if (node.fn === 'sum')
        return finite(state, total, node);
    return counted === 0 ? undefined : finite(state, total / counted, node);
}
function compare(node, left, right, state) {
    if (left === undefined || right === undefined || left === null || right === null)
        return undefined;
    if (typeof left === 'number' && typeof right === 'number') {
        return node.fn === 'gt'
            ? left > right
            : node.fn === 'gte'
                ? left >= right
                : node.fn === 'lt'
                    ? left < right
                    : left <= right;
    }
    if (typeof left === 'string' && typeof right === 'string') {
        return node.fn === 'gt'
            ? left > right
            : node.fn === 'gte'
                ? left >= right
                : node.fn === 'lt'
                    ? left < right
                    : left <= right;
    }
    state.report('TYPE_ERROR', 'warning', `${node.fn} compares two numbers or two strings`, node.pointer);
    return undefined;
}
function evaluateCall(state, node, scope) {
    switch (node.fn) {
        case 'add':
        case 'mul': {
            let accumulator = node.fn === 'add' ? 0 : 1;
            for (let i = 0; i < node.args.length; i += 1) {
                const operand = numberOf(state, argument(state, node, i, scope), node);
                if (operand === undefined)
                    return undefined;
                accumulator = node.fn === 'add' ? accumulator + operand : accumulator * operand;
            }
            return finite(state, accumulator, node);
        }
        case 'sub':
        case 'div':
        case 'mod': {
            const x = numberOf(state, argument(state, node, 0, scope), node);
            const y = numberOf(state, argument(state, node, 1, scope), node);
            if (x === undefined || y === undefined)
                return undefined;
            if (node.fn === 'sub')
                return finite(state, x - y, node);
            if (y === 0) {
                state.report('DIVISION_BY_ZERO', 'warning', `${node.fn} by zero`, node.pointer);
                return undefined;
            }
            return finite(state, node.fn === 'div' ? x / y : x % y, node);
        }
        case 'round': {
            const x = numberOf(state, argument(state, node, 0, scope), node);
            const digits = node.args.length > 1 ? numberOf(state, argument(state, node, 1, scope), node) : 0;
            if (x === undefined || digits === undefined)
                return undefined;
            if (!Number.isInteger(digits) || digits < 0 || digits > 10) {
                state.report('TYPE_ERROR', 'warning', 'round digits must be an integer from 0 to 10', node.pointer);
                return undefined;
            }
            return finite(state, roundHalfAwayFromZero(x, digits), node);
        }
        case 'abs': {
            const x = numberOf(state, argument(state, node, 0, scope), node);
            return x === undefined ? undefined : Math.abs(x);
        }
        case 'number': {
            const value = argument(state, node, 0, scope);
            if (typeof value === 'number')
                return value;
            if (value === undefined || value === null)
                return undefined;
            if (typeof value !== 'string') {
                state.report('TYPE_ERROR', 'warning', 'number expects a string or number', node.pointer);
                return undefined;
            }
            if (!DECIMAL.test(value)) {
                state.report('TYPE_ERROR', 'warning', 'not a decimal number', node.pointer);
                return undefined;
            }
            return finite(state, Number(value), node);
        }
        case 'min':
        case 'max': {
            if (node.args.length === 1)
                return aggregate(state, node, scope);
            let extreme;
            for (let i = 0; i < node.args.length; i += 1) {
                const operand = numberOf(state, argument(state, node, i, scope), node);
                if (operand === undefined)
                    return undefined;
                if (extreme === undefined)
                    extreme = operand;
                else
                    extreme = node.fn === 'min' ? Math.min(extreme, operand) : Math.max(extreme, operand);
            }
            return extreme;
        }
        case 'sum':
        case 'avg':
        case 'count':
            return aggregate(state, node, scope);
        case 'eq':
            return deepEqual(argument(state, node, 0, scope), argument(state, node, 1, scope));
        case 'ne':
            return !deepEqual(argument(state, node, 0, scope), argument(state, node, 1, scope));
        case 'gt':
        case 'gte':
        case 'lt':
        case 'lte':
            return compare(node, argument(state, node, 0, scope), argument(state, node, 1, scope), state);
        case 'and':
        case 'or': {
            for (let i = 0; i < node.args.length; i += 1) {
                const truthy = isTruthy(argument(state, node, i, scope));
                if (node.fn === 'and' && !truthy)
                    return false;
                if (node.fn === 'or' && truthy)
                    return true;
            }
            return node.fn === 'and';
        }
        case 'not':
            return !isTruthy(argument(state, node, 0, scope));
        case 'if':
            return isTruthy(argument(state, node, 0, scope))
                ? argument(state, node, 1, scope)
                : argument(state, node, 2, scope);
        case 'coalesce': {
            for (let i = 0; i < node.args.length; i += 1) {
                const value = argument(state, node, i, scope);
                if (value !== undefined && value !== null)
                    return value;
            }
            return undefined;
        }
        case 'exists':
            return argument(state, node, 0, scope) !== undefined;
        case 'isEmpty':
            return isEmpty(argument(state, node, 0, scope));
        case 'contains': {
            const container = argument(state, node, 0, scope);
            const needle = argument(state, node, 1, scope);
            if (typeof container === 'string' && typeof needle === 'string')
                return container.includes(needle);
            if (Array.isArray(container) && needle !== undefined) {
                return container.some((member) => deepEqual(member, needle));
            }
            return false;
        }
        case 'in': {
            const needle = argument(state, node, 0, scope);
            const list = argument(state, node, 1, scope);
            return (Array.isArray(list) &&
                needle !== undefined &&
                list.some((member) => deepEqual(member, needle)));
        }
        case 'concat': {
            let text = '';
            for (let i = 0; i < node.args.length; i += 1) {
                const value = argument(state, node, i, scope);
                if (value === undefined || value === null)
                    continue;
                if (typeof value === 'string')
                    text += value;
                else if (typeof value === 'number' || typeof value === 'boolean')
                    text += String(value);
                if (text.length > state.limits.maxStringLength) {
                    state.report('LIMIT_EXCEEDED', 'error', 'concat result is too long', node.pointer);
                    return undefined;
                }
            }
            return text;
        }
        case 'upper':
        case 'lower':
        case 'trim': {
            const value = argument(state, node, 0, scope);
            if (typeof value !== 'string') {
                if (value === undefined || value === null)
                    return undefined;
                state.report('TYPE_ERROR', 'warning', `${node.fn} expects a string`, node.pointer);
                return undefined;
            }
            return node.fn === 'upper'
                ? value.toUpperCase()
                : node.fn === 'lower'
                    ? value.toLowerCase()
                    : value.trim();
        }
        case 'length': {
            const value = argument(state, node, 0, scope);
            if (typeof value === 'string' || Array.isArray(value))
                return value.length;
            if (value === undefined || value === null)
                return undefined;
            state.report('TYPE_ERROR', 'warning', 'length expects a string or array', node.pointer);
            return undefined;
        }
        case 'substr': {
            const value = argument(state, node, 0, scope);
            const start = numberOf(state, argument(state, node, 1, scope), node);
            const length = node.args.length > 2 ? numberOf(state, argument(state, node, 2, scope), node) : undefined;
            if (typeof value !== 'string' || start === undefined)
                return undefined;
            return length === undefined ? value.slice(start) : value.slice(start, start + length);
        }
        case 'format': {
            const name = argument(state, node, 0, scope);
            const value = argument(state, node, 1, scope);
            if (typeof name !== 'string' || value === undefined || value === null)
                return undefined;
            const formatter = state.formatters.get(name);
            if (formatter === undefined) {
                state.report('UNKNOWN_FORMATTER', 'warning', `unknown formatter ${name}`, node.pointer);
                return undefined;
            }
            const options = [];
            for (let i = 2; i < node.args.length; i += 1) {
                const option = argument(state, node, i, scope);
                if (option !== undefined)
                    options.push(option);
            }
            try {
                return formatter(value, options);
            }
            catch {
                state.report('FORMATTER_FAILURE', 'warning', `formatter ${name} failed`, node.pointer);
                return undefined;
            }
        }
    }
}
function evaluate(state, node, scope) {
    state.steps += 1;
    if (state.steps > state.limits.maxEvaluationSteps) {
        if (!state.aborted) {
            state.report('LIMIT_EXCEEDED', 'error', 'evaluation step limit exceeded', '');
        }
        state.aborted = true;
        return undefined;
    }
    if (state.aborted)
        return undefined;
    switch (node.kind) {
        case 'literal':
            return node.value;
        case 'path':
            return evaluatePath(state, node, scope);
        case 'call':
            return evaluateCall(state, node, scope);
    }
}
export function createEvaluator(options = {}) {
    const limits = options.limits ?? DEFAULT_LIMITS;
    const formatters = options.formatters ?? NO_FORMATTERS;
    const shared = new EvalState(limits, formatters);
    let busy = false;
    return {
        evaluate(expression, scope) {
            const state = busy ? new EvalState(limits, formatters) : shared;
            const owner = state === shared;
            if (owner)
                busy = true;
            try {
                state.reset();
                const value = evaluate(state, expression.root, scope);
                return {
                    value: state.aborted ? undefined : value,
                    diagnostics: state.collector?.list() ?? NO_DIAGNOSTICS,
                };
            }
            finally {
                if (owner)
                    busy = false;
            }
        },
    };
}
export function evaluateExpression(expression, scope, options = {}) {
    return createEvaluator(options).evaluate(expression, scope);
}
