import { checkBindings } from '../schema-assist/bindings.js';
import { validateTemplateSemantics } from './semantic.js';
import { isValidTemplate, validateTemplateStructure } from './structure.js';
export function validateTemplate(input, options = {}) {
    if (!isValidTemplate(input, options)) {
        return {
            valid: false,
            template: undefined,
            diagnostics: validateTemplateStructure(input, options).diagnostics,
        };
    }
    const semantic = validateTemplateSemantics(input, options);
    const diagnostics = options.dataSchema === undefined
        ? semantic
        : [
            ...semantic,
            ...checkBindings(input, options.dataSchema, options.limits === undefined ? {} : { limits: options.limits }),
        ];
    const valid = !diagnostics.some((diagnostic) => diagnostic.severity === 'error');
    return { valid, template: valid ? input : undefined, diagnostics };
}
