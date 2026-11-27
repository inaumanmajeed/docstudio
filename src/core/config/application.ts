import type { JsonObject } from '../json.js';
import { DEFAULT_LIMITS } from '../limits.js';
import { CONFIG_PROPERTIES, SHARED_DEFINITIONS } from '../template/schema.js';
import { createCfworkerValidator } from '../validation/cfworker.js';
import type { SchemaValidator } from '../validation/port.js';
import {
  validateAgainst,
  type StructureOptions,
  type StructureResult,
} from '../validation/structure.js';
import { LOCK_PATTERN } from './locks.js';
import type { ApplicationConfig } from './types.js';

export const APPLICATION_CONFIG_SCHEMA: JsonObject = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'DocStudio application configuration',
  type: 'object',
  properties: {
    ...CONFIG_PROPERTIES,
    style: { $ref: '#/$defs/style' },
    styles: { type: 'object', additionalProperties: { $ref: '#/$defs/style' } },
    themes: {
      type: 'object',
      additionalProperties: {
        type: 'object',
        required: ['tokens'],
        properties: { tokens: { $ref: '#/$defs/tokens' } },
        additionalProperties: false,
      },
    },
    locks: {
      type: 'array',
      items: { type: 'string', pattern: LOCK_PATTERN, maxLength: 160 },
      maxItems: 256,
    },
  },
  additionalProperties: false,
  $defs: SHARED_DEFINITIONS,
};

let defaultValidator: SchemaValidator | undefined;

function applicationValidator(): SchemaValidator {
  defaultValidator ??= createCfworkerValidator(APPLICATION_CONFIG_SCHEMA);
  return defaultValidator;
}

export function validateApplicationConfig(
  input: unknown,
  options: StructureOptions = {},
): StructureResult {
  return validateAgainst(
    options.validator ?? applicationValidator(),
    input,
    options.limits ?? DEFAULT_LIMITS,
  );
}

export function isApplicationConfig(
  input: unknown,
  options: StructureOptions = {},
): input is ApplicationConfig {
  return validateApplicationConfig(input, options).valid;
}
