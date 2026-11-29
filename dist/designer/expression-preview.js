import { createBinder, createFormatterRegistry, DEFAULT_PLACEHOLDER, parseExpression, } from '../core/index.js';
import { isJsonObject } from './model.js';
export function previewEnvironment(document, formatters) {
    const config = isJsonObject(document) ? document['config'] : undefined;
    const settings = isJsonObject(config) ? config : {};
    const missing = settings['missingData'];
    const policy = missing === 'blank' || missing === 'warn' || missing === 'error' ? missing : 'placeholder';
    const locale = typeof settings['locale'] === 'string' ? settings['locale'] : 'en';
    return { policy, formatters: formatters ?? createFormatterRegistry({ locale }) };
}
const NOTHING = undefined;
function typeName(value) {
    if (value === undefined)
        return 'undefined';
    if (value === null)
        return 'null';
    if (Array.isArray(value))
        return 'array';
    return typeof value;
}
export function summarize(value, limit = 80) {
    if (value === undefined)
        return 'undefined';
    const text = JSON.stringify(value);
    return text.length > limit ? `${text.slice(0, limit - 1)}...` : text;
}
export function previewExpression(expr, scope, options) {
    const parsed = parseExpression(expr, options.limits === undefined ? {} : { limits: options.limits });
    if (parsed.expression === undefined) {
        return {
            state: 'invalid',
            text: '',
            valueType: 'undefined',
            value: NOTHING,
            binding: 'invalid',
            diagnostics: parsed.diagnostics,
        };
    }
    if (scope === undefined) {
        return {
            state: 'unavailable',
            text: '',
            valueType: 'undefined',
            value: NOTHING,
            binding: 'no rows in the sample data',
            diagnostics: parsed.diagnostics,
        };
    }
    const binder = createBinder({
        policy: options.policy ?? 'placeholder',
        placeholder: options.placeholder ?? DEFAULT_PLACEHOLDER,
        ...(options.limits === undefined ? {} : { limits: options.limits }),
        ...(options.formatters === undefined ? {} : { formatters: options.formatters }),
    });
    const value = binder.value(parsed.expression, scope);
    if (options.purpose === 'condition') {
        const truthy = binder.condition(parsed.expression, scope);
        const report = binder.report();
        return {
            state: report.diagnostics.some((d) => d.severity === 'error') ? 'failed' : 'ok',
            text: truthy ? 'true' : 'false',
            valueType: typeName(value),
            value,
            binding: truthy ? 'shown' : 'hidden',
            diagnostics: [...parsed.diagnostics, ...report.diagnostics],
        };
    }
    if (options.purpose === 'collection') {
        const collection = binder.bindCollection(parsed.expression, scope);
        const report = binder.report();
        const count = collection.items.length;
        return {
            state: collection.failed ? 'failed' : 'ok',
            text: `${String(count)} ${count === 1 ? 'row' : 'rows'}`,
            valueType: collection.state === 'present' || collection.state === 'empty' ? 'array' : typeName(value),
            value,
            binding: collection.state,
            diagnostics: [...parsed.diagnostics, ...report.diagnostics],
        };
    }
    const result = binder.bindText(parsed.expression, scope);
    const report = binder.report();
    return {
        state: result.failed ? 'failed' : 'ok',
        text: result.text,
        valueType: typeName(value),
        value,
        binding: result.state,
        diagnostics: [...parsed.diagnostics, ...report.diagnostics],
    };
}
