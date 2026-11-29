import type { JsonObject } from '../json.js';
export interface SchemaIssue {
    readonly pointer: string;
    readonly keyword: string;
    readonly message: string;
}
export interface SchemaCheck {
    readonly valid: boolean;
    readonly issues: readonly SchemaIssue[];
}
export interface SchemaValidator {
    check(instance: unknown, maxIssues: number): SchemaCheck;
}
export type SchemaValidatorFactory = (schema: JsonObject) => SchemaValidator;
