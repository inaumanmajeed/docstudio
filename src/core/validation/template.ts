import type { Diagnostic } from '../diagnostics.js';
import type { Template } from '../template/types.js';
import { validateTemplateSemantics, type SemanticOptions } from './semantic.js';
import { isValidTemplate, validateTemplateStructure, type StructureOptions } from './structure.js';

export interface TemplateValidation {
  readonly valid: boolean;
  readonly template: Template | undefined;
  readonly diagnostics: readonly Diagnostic[];
}

export type ValidateTemplateOptions = StructureOptions & Omit<SemanticOptions, 'limits'>;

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
  const diagnostics = validateTemplateSemantics(input, options);
  const valid = !diagnostics.some((diagnostic) => diagnostic.severity === 'error');
  return { valid, template: valid ? input : undefined, diagnostics };
}
