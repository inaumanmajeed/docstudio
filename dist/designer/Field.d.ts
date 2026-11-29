import { type JsonValue } from '../core/index.js';
import { type NodeScope } from './data-context.js';
import { type FieldSpec } from './schema-fields.js';
export declare function formatValue(value: JsonValue | undefined): string;
export interface FieldProps {
    readonly spec: FieldSpec;
    readonly label: string;
    readonly value: JsonValue | undefined;
    readonly disabled: boolean;
    readonly title?: string;
    readonly scope?: NodeScope;
    readonly prefix?: string;
    readonly unit?: string;
    readonly hint?: string;
    readonly placeholder?: string;
    readonly mixed?: boolean;
    readonly onCommit: (value: JsonValue | undefined) => void;
}
declare function FieldBase(props: FieldProps): React.JSX.Element;
export declare const Field: import("react").MemoExoticComponent<typeof FieldBase>;
export {};
