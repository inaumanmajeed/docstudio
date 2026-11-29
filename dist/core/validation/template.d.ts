import type { Diagnostic } from '../diagnostics.js';
import type { Template } from '../template/types.js';
import type { DataSchema } from '../schema-assist/schema.js';
import { type SemanticOptions } from './semantic.js';
import { type StructureOptions } from './structure.js';
export interface TemplateValidation {
    readonly valid: boolean;
    readonly template: Template | undefined;
    readonly diagnostics: readonly Diagnostic[];
}
export type ValidateTemplateOptions = StructureOptions & Omit<SemanticOptions, 'limits'> & {
    readonly dataSchema?: DataSchema;
};
export declare function validateTemplate(input: unknown, options?: ValidateTemplateOptions): TemplateValidation;
