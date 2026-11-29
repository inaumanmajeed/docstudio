import { createDiagnostic } from './diagnostics.js';
import { isPlainObject } from './json.js';
import { DEFAULT_LIMITS } from './limits.js';
import { pointerOf } from './traversal.js';
const CACHEABLE_STRING_LENGTH = 32;
const MAX_CACHED_STRINGS = 4096;
export function canonicalizeTo(value, sink, limits = DEFAULT_LIMITS) {
    const stack = [];
    const serialized = new Map();
    let nodes = 0;
    let chars = 0;
    const fail = (code, message) => [
        createDiagnostic(code, 'error', message, pointerOf(stack)),
    ];
    const quote = (text) => {
        if (text.length > CACHEABLE_STRING_LENGTH)
            return JSON.stringify(text);
        let quoted = serialized.get(text);
        if (quoted === undefined) {
            quoted = JSON.stringify(text);
            if (serialized.size < MAX_CACHED_STRINGS)
                serialized.set(text, quoted);
        }
        return quoted;
    };
    const emit = (chunk) => {
        chars += chunk.length;
        if (chars > limits.maxJsonChars)
            return false;
        sink(chunk);
        return true;
    };
    const writeValue = (current) => {
        nodes += 1;
        if (nodes > limits.maxJsonNodes)
            return fail('LIMIT_EXCEEDED', 'too many JSON values');
        if (current === null) {
            return emit('null') ? undefined : fail('LIMIT_EXCEEDED', 'canonical output too large');
        }
        switch (typeof current) {
            case 'boolean':
                return emit(current ? 'true' : 'false')
                    ? undefined
                    : fail('LIMIT_EXCEEDED', 'canonical output too large');
            case 'number':
                if (!Number.isFinite(current)) {
                    return fail('INVALID_JSON_VALUE', 'numbers must be finite');
                }
                return emit(JSON.stringify(current))
                    ? undefined
                    : fail('LIMIT_EXCEEDED', 'canonical output too large');
            case 'string':
                if (current.length > limits.maxStringLength) {
                    return fail('LIMIT_EXCEEDED', 'string is too long');
                }
                return emit(quote(current))
                    ? undefined
                    : fail('LIMIT_EXCEEDED', 'canonical output too large');
            case 'object':
                break;
            case 'undefined':
            case 'function':
            case 'symbol':
            case 'bigint':
                return fail('INVALID_JSON_VALUE', `unsupported value of type ${typeof current}`);
        }
        if (stack.length + 1 > limits.maxJsonDepth) {
            return fail('LIMIT_EXCEEDED', 'nesting is too deep');
        }
        if (Array.isArray(current)) {
            if (current.length > limits.maxArrayLength) {
                return fail('LIMIT_EXCEEDED', 'array is too long');
            }
            if (!emit('['))
                return fail('LIMIT_EXCEEDED', 'canonical output too large');
            stack.push({ kind: 'array', items: current, index: 0 });
            return undefined;
        }
        if (!isPlainObject(current)) {
            return fail('INVALID_JSON_VALUE', 'only plain objects and arrays are supported');
        }
        const keys = Object.keys(current);
        if (keys.length > limits.maxObjectKeys) {
            return fail('LIMIT_EXCEEDED', 'object has too many keys');
        }
        keys.sort();
        if (!emit('{'))
            return fail('LIMIT_EXCEEDED', 'canonical output too large');
        stack.push({ kind: 'object', source: current, keys, index: 0 });
        return undefined;
    };
    try {
        const first = writeValue(value);
        if (first !== undefined)
            return first;
        while (stack.length > 0) {
            const frame = stack[stack.length - 1];
            if (frame === undefined)
                break;
            if (frame.kind === 'array') {
                if (frame.index >= frame.items.length) {
                    stack.pop();
                    if (!emit(']'))
                        return fail('LIMIT_EXCEEDED', 'canonical output too large');
                    continue;
                }
                if (frame.index > 0 && !emit(',')) {
                    return fail('LIMIT_EXCEEDED', 'canonical output too large');
                }
                const item = frame.items[frame.index];
                frame.index += 1;
                const problem = writeValue(item);
                if (problem !== undefined)
                    return problem;
                continue;
            }
            if (frame.index >= frame.keys.length) {
                stack.pop();
                if (!emit('}'))
                    return fail('LIMIT_EXCEEDED', 'canonical output too large');
                continue;
            }
            const key = frame.keys[frame.index] ?? '';
            if (key.length > limits.maxStringLength)
                return fail('LIMIT_EXCEEDED', 'key is too long');
            const prefix = `${frame.index > 0 ? ',' : ''}${quote(key)}:`;
            if (!emit(prefix))
                return fail('LIMIT_EXCEEDED', 'canonical output too large');
            const member = frame.source[key];
            frame.index += 1;
            const problem = writeValue(member);
            if (problem !== undefined)
                return problem;
        }
        return [];
    }
    catch {
        return fail('INVALID_JSON_VALUE', 'value could not be read as plain JSON data');
    }
}
export function canonicalize(value, limits = DEFAULT_LIMITS) {
    let text = '';
    const diagnostics = canonicalizeTo(value, (chunk) => {
        text += chunk;
    }, limits);
    if (diagnostics.length > 0)
        return { ok: false, diagnostics };
    return { ok: true, text };
}
