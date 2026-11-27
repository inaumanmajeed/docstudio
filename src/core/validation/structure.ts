import { createCollector, createDiagnostic, type Diagnostic } from '../diagnostics.js';
import { DEFAULT_LIMITS, type Limits } from '../limits.js';
import { TEMPLATE_SCHEMA } from '../template/schema.js';
import type { Template } from '../template/types.js';
import { createCfworkerValidator } from './cfworker.js';
import type { SchemaValidator } from './port.js';
import { scanJson } from './scan.js';

export interface StructureOptions {
  readonly limits?: Limits;
  readonly validator?: SchemaValidator;
}

export interface StructureResult {
  readonly valid: boolean;
  readonly diagnostics: readonly Diagnostic[];
}

let defaultValidator: SchemaValidator | undefined;

function templateValidator(): SchemaValidator {
  defaultValidator ??= createCfworkerValidator(TEMPLATE_SCHEMA);
  return defaultValidator;
}

export function validateAgainst(
  validator: SchemaValidator,
  input: unknown,
  limits: Limits,
): StructureResult {
  const problems = scanJson(input, limits);
  if (problems.length > 0) return { valid: false, diagnostics: problems };
  const collector = createCollector(limits.maxDiagnostics);
  try {
    const check = validator.check(input, limits.maxDiagnostics);
    if (check.valid) return { valid: true, diagnostics: [] };
    for (const issue of check.issues) {
      collector.add(createDiagnostic('SCHEMA_VIOLATION', 'error', issue.message, issue.pointer));
    }
  } catch {
    collector.add(
      createDiagnostic(
        'VALIDATOR_FAILURE',
        'error',
        'the schema validator failed unexpectedly',
        '',
      ),
    );
  }
  return { valid: false, diagnostics: collector.list() };
}

export function validateTemplateStructure(
  input: unknown,
  options: StructureOptions = {},
): StructureResult {
  return validateAgainst(
    options.validator ?? templateValidator(),
    input,
    options.limits ?? DEFAULT_LIMITS,
  );
}

export function isValidTemplate(input: unknown, options: StructureOptions = {}): input is Template {
  return validateTemplateStructure(input, options).valid;
}
