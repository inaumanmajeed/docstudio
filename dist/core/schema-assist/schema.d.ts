import { type JsonObject } from '../json.js';
import type { PathSegment } from '../expr/compiled.js';
export type DataSchema = JsonObject;
export type SchemaStep = {
    readonly kind: 'found';
    readonly schema: DataSchema;
} | {
    readonly kind: 'unknown';
} | {
    readonly kind: 'missing';
    readonly known: readonly string[];
};
export declare function schemaTypes(schema: DataSchema): readonly string[];
export declare function propertiesOf(schema: DataSchema): DataSchema | undefined;
export declare function itemsOf(schema: DataSchema): DataSchema | undefined;
export declare function isKnown(schema: DataSchema): boolean;
export declare function stepInto(schema: DataSchema, segment: PathSegment): SchemaStep;
export interface SchemaResolution {
    readonly step: SchemaStep;
    readonly failedAt: number;
}
export declare function resolveSegments(schema: DataSchema, segments: readonly PathSegment[]): SchemaResolution;
export declare function closestName(name: string, candidates: readonly string[]): string | undefined;
