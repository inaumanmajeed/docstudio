import type { JsonObject, JsonValue } from '../json.js';
export declare const TEMPLATE_SCHEMA_VERSION = "1.0.0";
export declare const NODE_TYPES: readonly ["text", "image", "divider", "shape", "stack", "row", "grid", "fixed", "section", "table", "repeater", "pageNumber", "qr", "barcode", "component", "slot"];
export declare const PAGE_CONFIG_SCHEMA: JsonObject;
export declare const CONFIG_PROPERTIES: Record<string, JsonValue>;
export declare const SHARED_DEFINITIONS: Record<string, JsonObject>;
export declare const PATTERNS: {
    readonly color: "^(#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|[A-Za-z]{3,20})$";
    readonly fontFamily: "^[A-Za-z0-9 _,-]{1,128}$";
    readonly identifier: "^[A-Za-z][A-Za-z0-9_-]{0,63}$";
    readonly locale: "^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$";
    readonly tokenName: "^[A-Za-z0-9_.-]{1,128}$";
};
export declare const TEMPLATE_SCHEMA: JsonObject;
