import { createDiagnostic } from './diagnostics.js';
import { isPlainObject } from './json.js';
export const DEFAULT_LIMITS = Object.freeze({
    maxJsonDepth: 128,
    maxJsonNodes: 1_000_000,
    maxJsonChars: 16_777_216,
    maxStringLength: 1_000_000,
    maxArrayLength: 1_000_000,
    maxObjectKeys: 10_000,
    maxTemplateNodes: 5_000,
    maxExpressionDepth: 32,
    maxExpressionNodes: 2_000,
    maxEvaluationSteps: 1_000_000,
    maxRepeaterRows: 100_000,
    maxCompositeDepth: 8,
    maxDiagnostics: 500,
    maxTraceEntries: 10_000,
});
export const LIMIT_CEILINGS = Object.freeze({
    maxJsonDepth: 1_024,
    maxJsonNodes: 50_000_000,
    maxJsonChars: 536_870_912,
    maxStringLength: 100_000_000,
    maxArrayLength: 50_000_000,
    maxObjectKeys: 1_000_000,
    maxTemplateNodes: 1_000_000,
    maxExpressionDepth: 256,
    maxExpressionNodes: 100_000,
    maxEvaluationSteps: 1_000_000_000,
    maxRepeaterRows: 10_000_000,
    maxCompositeDepth: 64,
    maxDiagnostics: 100_000,
    maxTraceEntries: 1_000_000,
});
export const LIMIT_NAMES = [
    'maxJsonDepth',
    'maxJsonNodes',
    'maxJsonChars',
    'maxStringLength',
    'maxArrayLength',
    'maxObjectKeys',
    'maxTemplateNodes',
    'maxExpressionDepth',
    'maxExpressionNodes',
    'maxEvaluationSteps',
    'maxRepeaterRows',
    'maxCompositeDepth',
    'maxDiagnostics',
    'maxTraceEntries',
];
function isLimitName(name) {
    return LIMIT_NAMES.some((known) => known === name);
}
export function normalizeLimits(overrides) {
    if (overrides === undefined)
        return { limits: DEFAULT_LIMITS, diagnostics: [] };
    const diagnostics = [];
    if (!isPlainObject(overrides)) {
        diagnostics.push(createDiagnostic('INVALID_LIMIT', 'error', 'limits must be an object of numbers', ''));
        return { limits: DEFAULT_LIMITS, diagnostics };
    }
    const accepted = new Map();
    for (const [name, value] of Object.entries(overrides)) {
        const path = `/${name}`;
        if (!isLimitName(name)) {
            diagnostics.push(createDiagnostic('INVALID_LIMIT', 'warning', `unknown limit ${name}`, path));
            continue;
        }
        if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
            diagnostics.push(createDiagnostic('INVALID_LIMIT', 'error', `${name} must be a positive integer`, path));
            continue;
        }
        if (value > LIMIT_CEILINGS[name]) {
            diagnostics.push(createDiagnostic('INVALID_LIMIT', 'error', `${name} exceeds the ceiling of ${String(LIMIT_CEILINGS[name])}`, path));
            continue;
        }
        accepted.set(name, value);
    }
    const pick = (name) => accepted.get(name) ?? DEFAULT_LIMITS[name];
    const limits = Object.freeze({
        maxJsonDepth: pick('maxJsonDepth'),
        maxJsonNodes: pick('maxJsonNodes'),
        maxJsonChars: pick('maxJsonChars'),
        maxStringLength: pick('maxStringLength'),
        maxArrayLength: pick('maxArrayLength'),
        maxObjectKeys: pick('maxObjectKeys'),
        maxTemplateNodes: pick('maxTemplateNodes'),
        maxExpressionDepth: pick('maxExpressionDepth'),
        maxExpressionNodes: pick('maxExpressionNodes'),
        maxEvaluationSteps: pick('maxEvaluationSteps'),
        maxRepeaterRows: pick('maxRepeaterRows'),
        maxCompositeDepth: pick('maxCompositeDepth'),
        maxDiagnostics: pick('maxDiagnostics'),
        maxTraceEntries: pick('maxTraceEntries'),
    });
    return { limits, diagnostics };
}
