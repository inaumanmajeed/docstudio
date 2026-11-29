import { createCollector, createDiagnostic } from '../diagnostics.js';
import { createEvaluator, isTruthy, } from '../expr/evaluate.js';
import { DEFAULT_LIMITS } from '../limits.js';
export const DEFAULT_PLACEHOLDER = '-';
const PREVIEW_LENGTH = 80;
function valueTypeOf(value) {
    if (value === undefined)
        return 'undefined';
    if (value === null)
        return 'null';
    if (Array.isArray(value))
        return 'array';
    if (typeof value === 'string')
        return 'string';
    if (typeof value === 'number')
        return 'number';
    if (typeof value === 'boolean')
        return 'boolean';
    return 'object';
}
function previewOf(value) {
    if (value === undefined)
        return 'undefined';
    const text = JSON.stringify(value);
    return text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH)}...` : text;
}
function displayText(value) {
    if (typeof value === 'string')
        return value;
    if (typeof value === 'number' || typeof value === 'boolean')
        return String(value);
    return '';
}
function textState(value) {
    if (value === undefined)
        return 'missing';
    if (value === null)
        return 'null';
    if (typeof value === 'string')
        return value === '' ? 'empty' : 'present';
    if (typeof value === 'number' || typeof value === 'boolean')
        return 'present';
    return 'wrongType';
}
function collectionState(value) {
    if (value === undefined)
        return 'missing';
    if (value === null)
        return 'null';
    if (Array.isArray(value))
        return value.length === 0 ? 'empty' : 'present';
    return 'wrongType';
}
function labelOf(expression) {
    const root = expression.root;
    if (root.kind === 'path')
        return root.source;
    if (root.kind === 'call')
        return root.fn;
    return 'value';
}
export function createBinder(options = {}) {
    const limits = options.limits ?? DEFAULT_LIMITS;
    const defaultPolicy = options.policy ?? 'placeholder';
    const placeholder = options.placeholder ?? DEFAULT_PLACEHOLDER;
    const evaluator = options.formatters === undefined
        ? createEvaluator({ limits })
        : createEvaluator({ limits, formatters: options.formatters });
    const collector = createCollector(limits.maxDiagnostics);
    const tracing = options.trace === true;
    const entries = [];
    let traceTruncated = false;
    const record = (expression, value, state, outcome, scope) => {
        if (entries.length >= limits.maxTraceEntries) {
            traceTruncated = true;
            return;
        }
        const root = expression.root;
        let usedFallback = false;
        if (root.kind === 'path' && root.fallback !== undefined) {
            const raw = evaluator.evaluate({
                root: { ...root, fallback: undefined },
                nodeCount: expression.nodeCount,
                pointer: expression.pointer,
            }, scope).value;
            usedFallback = raw === undefined;
        }
        entries.push({
            pointer: expression.pointer,
            label: labelOf(expression),
            kind: root.kind,
            valueType: valueTypeOf(value),
            state,
            usedFallback,
            outcome,
            preview: previewOf(value),
        });
    };
    const evaluate = (expression, scope) => {
        const result = evaluator.evaluate(expression, scope);
        let failed = false;
        for (const diagnostic of result.diagnostics) {
            collector.add(diagnostic);
            if (diagnostic.severity === 'error')
                failed = true;
        }
        return { value: result.value, failed };
    };
    const missing = (policy, state, expression, expected) => {
        const label = labelOf(expression);
        if (state === 'wrongType') {
            const severity = policy === 'error' ? 'error' : 'warning';
            collector.add(createDiagnostic('WRONG_TYPE', severity, `"${label}" does not hold ${expected}`, expression.pointer));
            return policy === 'placeholder'
                ? { text: placeholder, outcome: 'placeholder', failed: false }
                : {
                    text: '',
                    outcome: policy === 'error' ? 'failed' : 'warned',
                    failed: policy === 'error',
                };
        }
        switch (policy) {
            case 'blank':
                return { text: '', outcome: 'blank', failed: false };
            case 'placeholder':
                return { text: placeholder, outcome: 'placeholder', failed: false };
            case 'warn':
                collector.add(createDiagnostic('MISSING_DATA', 'warning', `no value for "${label}"`, expression.pointer));
                return { text: '', outcome: 'warned', failed: false };
            case 'error':
                collector.add(createDiagnostic('MISSING_DATA', 'error', `no value for "${label}"`, expression.pointer));
                return { text: '', outcome: 'failed', failed: true };
        }
    };
    const bindText = (expression, scope, policy = defaultPolicy) => {
        const { value, failed: evaluationFailed } = evaluate(expression, scope);
        const state = textState(value);
        if (state === 'present' || state === 'empty') {
            if (tracing)
                record(expression, value, state, state === 'empty' ? 'empty' : 'value', scope);
            return { text: displayText(value), state, failed: evaluationFailed };
        }
        const handled = missing(policy, state, expression, 'text');
        if (tracing)
            record(expression, value, state, handled.outcome, scope);
        return { text: handled.text, state, failed: handled.failed || evaluationFailed };
    };
    return {
        bindText,
        bindSegments(segments, scope, policy = defaultPolicy) {
            let text = '';
            let failed = false;
            let state = 'present';
            for (const segment of segments) {
                const result = bindText(segment, scope, policy);
                text += result.text;
                if (result.failed)
                    failed = true;
                if (result.state !== 'present' && state === 'present')
                    state = result.state;
            }
            return { text, state: segments.length === 0 ? 'empty' : state, failed };
        },
        bindCollection(expression, scope, policy = defaultPolicy) {
            const { value, failed: evaluationFailed } = evaluate(expression, scope);
            const state = collectionState(value);
            if ((state === 'present' || state === 'empty') && Array.isArray(value)) {
                if (value.length > limits.maxRepeaterRows) {
                    collector.add(createDiagnostic('LIMIT_EXCEEDED', 'error', `"${labelOf(expression)}" has more than ${String(limits.maxRepeaterRows)} rows`, expression.pointer));
                    if (tracing)
                        record(expression, value, state, 'failed', scope);
                    return { items: [], state, failed: true };
                }
                if (tracing)
                    record(expression, value, state, state === 'empty' ? 'empty' : 'value', scope);
                return { items: value, state, failed: evaluationFailed };
            }
            const handled = missing(policy, state, expression, 'collection');
            if (tracing)
                record(expression, value, state, handled.outcome === 'placeholder' ? 'blank' : handled.outcome, scope);
            return { items: [], state, failed: handled.failed || evaluationFailed };
        },
        value(expression, scope) {
            return evaluate(expression, scope).value;
        },
        condition(expression, scope) {
            return isTruthy(evaluate(expression, scope).value);
        },
        report() {
            return { diagnostics: collector.list(), trace: entries, traceTruncated };
        },
    };
}
