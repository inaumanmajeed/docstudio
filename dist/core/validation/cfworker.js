import { Validator } from '@cfworker/json-schema';
const WRAPPER_KEYWORDS = new Set([
    'properties',
    'items',
    'prefixItems',
    'patternProperties',
    '$ref',
    'allOf',
    'oneOf',
    'if',
    'then',
    'else',
    'false',
]);
const BRANCH_DETAIL_KEYWORDS = new Set([
    'type',
    'enum',
    'const',
    'pattern',
    'minimum',
    'maximum',
    'exclusiveMinimum',
    'exclusiveMaximum',
    'minLength',
    'maxLength',
    'minItems',
    'maxItems',
    'required',
    'additionalProperties',
]);
function toPointer(instanceLocation) {
    return instanceLocation.startsWith('#') ? instanceLocation.slice(1) : instanceLocation;
}
function isWithin(pointer, ancestor) {
    return pointer === ancestor || pointer.startsWith(`${ancestor}/`);
}
export function createCfworkerValidator(schema) {
    const fast = new Validator(schema, '2020-12', true);
    const detailed = new Validator(schema, '2020-12', false);
    return {
        check(instance, maxIssues) {
            if (fast.validate(instance).valid)
                return { valid: true, issues: [] };
            const errors = detailed.validate(instance).errors;
            const anyOfPointers = errors
                .filter((error) => error.keyword === 'anyOf')
                .map((error) => toPointer(error.instanceLocation));
            const issues = [];
            const seen = new Set();
            for (const error of errors) {
                if (issues.length >= maxIssues)
                    break;
                if (WRAPPER_KEYWORDS.has(error.keyword))
                    continue;
                const pointer = toPointer(error.instanceLocation);
                if (BRANCH_DETAIL_KEYWORDS.has(error.keyword) &&
                    anyOfPointers.some((anyOfPointer) => isWithin(pointer, anyOfPointer))) {
                    continue;
                }
                const key = `${pointer}\u0000${error.keyword}\u0000${error.error}`;
                if (seen.has(key))
                    continue;
                seen.add(key);
                issues.push({ pointer, keyword: error.keyword, message: error.error });
            }
            if (issues.length === 0) {
                issues.push({
                    pointer: '',
                    keyword: 'schema',
                    message: 'The instance does not match the schema.',
                });
            }
            return { valid: false, issues };
        },
    };
}
