import type { Diagnostic } from '../diagnostics.js';
import type { Template } from '../template/types.js';
import { checkBindings } from '../schema-assist/bindings.js';
import type { DataSchema } from '../schema-assist/schema.js';
import { validateTemplateSemantics, type SemanticOptions } from './semantic.js';
import { isValidTemplate, validateTemplateStructure, type StructureOptions } from './structure.js';

export interface TemplateValidation {
  readonly valid: boolean;
  readonly template: Template | undefined;
  readonly diagnostics: readonly Diagnostic[];
}

export type ValidateTemplateOptions = StructureOptions &
  Omit<SemanticOptions, 'limits'> & { readonly dataSchema?: DataSchema };

export function validateTemplate(
  input: unknown,
  options: ValidateTemplateOptions = {},
): TemplateValidation {
  if (!isValidTemplate(input, options)) {
    return {
      valid: false,
      template: undefined,
      diagnostics: validateTemplateStructure(input, options).diagnostics,
    };
  }
  const semantic = validateTemplateSemantics(input, options);
  const diagnostics =
    options.dataSchema === undefined
      ? semantic
      : [
          ...semantic,
          ...checkBindings(
            input,
            options.dataSchema,
            options.limits === undefined ? {} : { limits: options.limits },
          ),
        ];
  const valid = !diagnostics.some((diagnostic) => diagnostic.severity === 'error');
  return { valid, template: valid ? input : undefined, diagnostics };
}
