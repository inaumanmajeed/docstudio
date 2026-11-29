import { type DataSchema } from './schema.js';
export interface BindingPath {
    readonly path: string;
    readonly type: string;
}
export interface ListPathsOptions {
    readonly maxPaths?: number;
    readonly maxDepth?: number;
}
export declare function listBindingPaths(schema: DataSchema, options?: ListPathsOptions): readonly BindingPath[];
export declare function resolveSchemaPath(schema: DataSchema, path: string): DataSchema | undefined;
