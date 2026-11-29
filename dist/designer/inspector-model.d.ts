import type { Messages } from './messages.js';
import type { FieldSpec } from './schema-fields.js';
export type StyleGroup = 'typography' | 'fill' | 'border' | 'spacing' | 'effects';
export declare const UNIT_FOR_KEY: Readonly<Record<string, string>>;
export declare const TYPOGRAPHY_KEYS: readonly string[];
export declare const GROUP_KEYS: Readonly<Record<StyleGroup, readonly string[]>>;
export declare function styleGroupsFor(type: string): readonly StyleGroup[];
export declare function shownStyleKeys(type: string): ReadonlySet<string>;
export interface TypeFields {
    readonly layout: readonly FieldSpec[];
    readonly data: readonly FieldSpec[];
    readonly own: readonly FieldSpec[];
}
export declare function splitTypeFields(fields: readonly FieldSpec[], skip: ReadonlySet<string>): TypeFields;
export declare function humanize(key: string): string;
export declare function labelFor(messages: Messages, key: string): string;
