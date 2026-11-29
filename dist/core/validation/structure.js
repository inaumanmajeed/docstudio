import { createCollector, createDiagnostic } from '../diagnostics.js';
import { DEFAULT_LIMITS } from '../limits.js';
import { TEMPLATE_SCHEMA } from '../template/schema.js';
import { createCfworkerValidator } from './cfworker.js';
import { scanJson } from './scan.js';
let defaultValidator;
function templateValidator() {
    defaultValidator ??= createCfworkerValidator(TEMPLATE_SCHEMA);
    return defaultValidator;
}
export function validateAgainst(validator, input, limits) {
    const problems = scanJson(input, limits);
    if (problems.length > 0)
        return { valid: false, diagnostics: problems };
    const collector = createCollector(limits.maxDiagnostics);
    try {
        const check = validator.check(input, limits.maxDiagnostics);
        if (check.valid)
            return { valid: true, diagnostics: [] };
        for (const issue of check.issues) {
            collector.add(createDiagnostic('SCHEMA_VIOLATION', 'error', issue.message, issue.pointer));
        }
    }
    catch {
        collector.add(createDiagnostic('VALIDATOR_FAILURE', 'error', 'the schema validator failed unexpectedly', ''));
    }
    return { valid: false, diagnostics: collector.list() };
}
export function validateTemplateStructure(input, options = {}) {
    return validateAgainst(options.validator ?? templateValidator(), input, options.limits ?? DEFAULT_LIMITS);
}
export function isValidTemplate(input, options = {}) {
    return validateTemplateStructure(input, options).valid;
}
