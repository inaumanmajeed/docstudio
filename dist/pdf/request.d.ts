import type { RequestValidation } from './types.js';
export declare const MIN_TIMEOUT_MS = 1000;
export declare const MAX_TIMEOUT_MS = 300000;
export declare function validatePdfRequest(input: unknown): RequestValidation;
