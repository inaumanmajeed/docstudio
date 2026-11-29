export type JsonPrimitive = null | boolean | number | string;
export type JsonValue = JsonPrimitive | JsonValue[] | {
    [key: string]: JsonValue;
};
export type JsonObject = {
    [key: string]: JsonValue;
};
export declare function isPlainObject(value: unknown): value is Record<string, unknown>;
export declare function isJsonValue(value: unknown): value is JsonValue;
