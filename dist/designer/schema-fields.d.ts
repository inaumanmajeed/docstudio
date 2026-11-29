import { type JsonValue } from '../core/index.js';
export type FieldKind = 'text' | 'number' | 'integer' | 'select' | 'boolean' | 'color' | 'size' | 'json';
export interface FieldSpec {
    readonly key: string;
    readonly kind: FieldKind;
    readonly options?: readonly string[];
    readonly min?: number;
    readonly max?: number;
    readonly required: boolean;
    readonly expression?: true;
}
export declare function fieldFromSchema(key: string, raw: unknown, required: boolean): FieldSpec;
export declare function nodeFields(type: string): readonly FieldSpec[];
export declare function styleFields(): readonly FieldSpec[];
export declare function frameFields(): readonly FieldSpec[];
export declare function sizeFields(): readonly FieldSpec[];
export type ParsedValue = {
    readonly ok: true;
    readonly value: JsonValue | undefined;
} | {
    readonly ok: false;
    readonly message: string;
};
export declare function parseFieldValue(field: FieldSpec, input: string): ParsedValue;
export interface PathField {
    readonly path: readonly string[];
    readonly spec: FieldSpec;
}
export declare function templateFields(): readonly PathField[];
