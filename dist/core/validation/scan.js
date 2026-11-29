import { createDiagnostic } from '../diagnostics.js';
import { isPlainObject } from '../json.js';
import { pointerOf } from '../traversal.js';
export function scanJson(value, limits, countTemplateNodes = true) {
    const stack = [];
    let nodes = 0;
    let templateNodes = 0;
    const fail = (code, message) => [
        createDiagnostic(code, 'error', message, pointerOf(stack)),
    ];
    const visit = (current) => {
        nodes += 1;
        if (nodes > limits.maxJsonNodes)
            return fail('LIMIT_EXCEEDED', 'too many JSON values');
        if (current === null)
            return undefined;
        switch (typeof current) {
            case 'boolean':
                return undefined;
            case 'number':
                return Number.isFinite(current)
                    ? undefined
                    : fail('INVALID_JSON_VALUE', 'numbers must be finite');
            case 'string':
                return current.length > limits.maxStringLength
                    ? fail('LIMIT_EXCEEDED', 'string is too long')
                    : undefined;
            case 'object':
                break;
            case 'undefined':
            case 'function':
            case 'symbol':
            case 'bigint':
                return fail('INVALID_JSON_VALUE', `unsupported value of type ${typeof current}`);
        }
        if (stack.length + 1 > limits.maxJsonDepth)
            return fail('LIMIT_EXCEEDED', 'nesting is too deep');
        if (Array.isArray(current)) {
            if (current.length > limits.maxArrayLength)
                return fail('LIMIT_EXCEEDED', 'array is too long');
            stack.push({ kind: 'array', items: current, index: 0 });
            return undefined;
        }
        if (!isPlainObject(current)) {
            return fail('INVALID_JSON_VALUE', 'only plain objects and arrays are supported');
        }
        const keys = Object.keys(current);
        if (keys.length > limits.maxObjectKeys)
            return fail('LIMIT_EXCEEDED', 'object has too many keys');
        if (countTemplateNodes &&
            typeof current['type'] === 'string' &&
            typeof current['id'] === 'string') {
            templateNodes += 1;
            if (templateNodes > limits.maxTemplateNodes) {
                return fail('LIMIT_EXCEEDED', 'too many template nodes');
            }
        }
        stack.push({ kind: 'object', source: current, keys, index: 0 });
        return undefined;
    };
    try {
        const first = visit(value);
        if (first !== undefined)
            return first;
        while (stack.length > 0) {
            const frame = stack[stack.length - 1];
            if (frame === undefined)
                break;
            if (frame.kind === 'array') {
                if (frame.index >= frame.items.length) {
                    stack.pop();
                    continue;
                }
                const item = frame.items[frame.index];
                frame.index += 1;
                const problem = visit(item);
                if (problem !== undefined)
                    return problem;
                continue;
            }
            if (frame.index >= frame.keys.length) {
                stack.pop();
                continue;
            }
            const key = frame.keys[frame.index] ?? '';
            if (key.length > limits.maxStringLength) {
                frame.index += 1;
                return fail('LIMIT_EXCEEDED', 'key is too long');
            }
            const member = frame.source[key];
            frame.index += 1;
            const problem = visit(member);
            if (problem !== undefined)
                return problem;
        }
        return [];
    }
    catch {
        return fail('INVALID_JSON_VALUE', 'value could not be read as plain JSON data');
    }
}
