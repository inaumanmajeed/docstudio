import { type Diagnostic } from '../diagnostics.js';
import { type Limits } from '../limits.js';
import type { Template } from '../template/types.js';
import type { SchemaValidator } from './port.js';
export interface StructureOptions {
    readonly limits?: Limits;
    readonly validator?: SchemaValidator;
}
export interface StructureResult {
    readonly valid: boolean;
    readonly diagnostics: readonly Diagnostic[];
}
export declare function validateAgainst(validator: SchemaValidator, input: unknown, limits: Limits): StructureResult;
export declare function validateTemplateStructure(input: unknown, options?: StructureOptions): StructureResult;
export declare function isValidTemplate(input: unknown, options?: StructureOptions): input is Template;
