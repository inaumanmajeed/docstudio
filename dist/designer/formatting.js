import { isValidExpression } from './expression-edit.js';
function fail(reason) {
    return { ok: false, reason };
}
function done(expr) {
    return isValidExpression(expr)
        ? { ok: true, value: expr }
        : fail('the result is not a valid expression');
}
export function parseFormatCall(expr) {
    if (typeof expr !== 'object' || expr === null || !('fn' in expr) || expr.fn !== 'format') {
        return undefined;
    }
    const [name, value, ...options] = expr.args;
    if (typeof name !== 'string' || value === undefined)
        return undefined;
    return { name, value, options };
}
function defaultFor(option) {
    if (option.fallback !== undefined)
        return option.fallback;
    return undefined;
}
export function applyFormat(value, descriptor) {
    const options = [];
    descriptor.options.forEach((option, position) => {
        if (!option.required)
            return;
        for (let fill = options.length; fill < position; fill += 1) {
            options.push(defaultFor(descriptor.options[fill] ?? option) ?? null);
        }
        options.push(defaultFor(option) ?? '');
    });
    return done({ fn: 'format', args: [descriptor.name, value, ...options] });
}
export function changeFormatter(call, descriptor) {
    return applyFormat(call.value, descriptor);
}
export function removeFormat(call) {
    return call.value;
}
export function validateOption(option, value) {
    if (option.kind === 'integer') {
        if (typeof value !== 'number' || !Number.isInteger(value))
            return `${option.label} must be a whole number`;
        if (option.min !== undefined && value < option.min)
            return `${option.label} must be at least ${String(option.min)}`;
        if (option.max !== undefined && value > option.max)
            return `${option.label} must be at most ${String(option.max)}`;
        return undefined;
    }
    if (typeof value !== 'string')
        return `${option.label} must be text`;
    if (option.kind === 'select') {
        return option.options?.includes(value) === true
            ? undefined
            : `${option.label} must be one of ${(option.options ?? []).join(', ')}`;
    }
    if (option.pattern !== undefined && !new RegExp(option.pattern).test(value)) {
        return `${option.label} is not valid`;
    }
    if (value === '' && option.required)
        return `${option.label} is required`;
    return undefined;
}
export function setFormatOption(call, descriptor, key, value) {
    const position = descriptor.options.findIndex((option) => option.key === key);
    const option = descriptor.options[position];
    if (option === undefined)
        return fail(`${key} is not an option of ${descriptor.name}`);
    const next = descriptor.options.map((_, index) => call.options[index]);
    if (value === undefined) {
        if (option.required)
            return fail(`${option.label} is required`);
        next[position] = undefined;
    }
    else {
        const problem = validateOption(option, value);
        if (problem !== undefined)
            return fail(problem);
        next[position] = value;
    }
    let last = -1;
    next.forEach((entry, index) => {
        if (entry !== undefined)
            last = index;
    });
    const options = [];
    for (let index = 0; index <= last; index += 1) {
        const entry = next[index];
        const own = descriptor.options[index];
        options.push(entry ?? (own === undefined ? null : (defaultFor(own) ?? null)));
    }
    return done({ fn: 'format', args: [descriptor.name, call.value, ...options] });
}
export function optionValue(call, index) {
    return call.options[index];
}
