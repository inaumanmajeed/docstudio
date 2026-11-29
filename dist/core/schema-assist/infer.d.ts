import { type JsonValue } from '../json.js';
import { type DataSchema } from './schema.js';
export interface InferOptions {
    readonly sampleLimit?: number;
}
export declare function mergeSchemas(a: DataSchema, b: DataSchema): DataSchema;
export declare function inferDataSchema(sample: JsonValue, options?: InferOptions): DataSchema;
