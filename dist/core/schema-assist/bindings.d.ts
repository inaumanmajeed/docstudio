import { type Diagnostic } from '../diagnostics.js';
import { type Limits } from '../limits.js';
import type { Template } from '../template/types.js';
import { type DataSchema } from './schema.js';
export interface CheckBindingsOptions {
    readonly limits?: Limits;
}
export declare function checkBindings(template: Template, schema: DataSchema, options?: CheckBindingsOptions): readonly Diagnostic[];
