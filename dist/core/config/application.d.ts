import type { JsonObject } from '../json.js';
import { type StructureOptions, type StructureResult } from '../validation/structure.js';
import type { ApplicationConfig } from './types.js';
export declare const APPLICATION_CONFIG_SCHEMA: JsonObject;
export declare function validateApplicationConfig(input: unknown, options?: StructureOptions): StructureResult;
export declare function isApplicationConfig(input: unknown, options?: StructureOptions): input is ApplicationConfig;
