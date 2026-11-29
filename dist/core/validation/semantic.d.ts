import { type Diagnostic } from '../diagnostics.js';
import type { Registry } from '../registry/types.js';
import { type Limits } from '../limits.js';
import type { Template } from '../template/types.js';
export interface SemanticOptions {
    readonly limits?: Limits;
    readonly registry?: Registry;
    readonly formatters?: ReadonlyMap<string, unknown>;
    readonly allowProps?: boolean;
    readonly allowSlots?: boolean;
}
export declare function validateTemplateSemantics(template: Template, options?: SemanticOptions): readonly Diagnostic[];
