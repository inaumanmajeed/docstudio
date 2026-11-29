import type { JsonObject, JsonValue } from '../core/index.js';
export interface TablePreview {
    readonly header: string;
    readonly headerText: string;
    readonly stripe: boolean;
    readonly lines: boolean;
    readonly footer: boolean;
}
export interface TableTemplate {
    readonly id: string;
    readonly preview: TablePreview;
    readonly rows: number;
    readonly columns: number;
    readonly data: boolean;
    readonly build: (columnCount: number) => TableStyling;
}
export interface TableStyling {
    readonly columnStyle?: JsonObject;
    readonly headerStyle?: JsonObject;
    readonly zebra: boolean;
    readonly footer?: readonly JsonValue[];
}
export declare const TABLE_TEMPLATES: readonly TableTemplate[];
export interface TableCurrent {
    readonly columns: readonly JsonValue[];
    readonly rows: readonly JsonValue[];
}
export declare function applyTemplate(template: TableTemplate, current: TableCurrent, columnCount: number, rowCount: number): Readonly<Record<string, JsonValue | undefined>>;
