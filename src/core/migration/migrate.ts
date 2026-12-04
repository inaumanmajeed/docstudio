import { cloneJson } from '../clone.js';
import { createDiagnostic, type Diagnostic } from '../diagnostics.js';
import { isJsonValue, isPlainObject, type JsonObject } from '../json.js';
import { DEFAULT_LIMITS, type Limits } from '../limits.js';
import { TEMPLATE_SCHEMA_VERSION } from '../template/schema.js';
import { scanJson } from '../validation/scan.js';
import { createMigrationRegistry, type MigrationRegistry } from './registry.js';
import { compareVersions, formatVersion, parseVersion } from './version.js';

export interface AppliedMigration {
  readonly from: string;
  readonly to: string;
}

export interface MigrateOptions {
  readonly registry?: MigrationRegistry;
  readonly target?: string;
  readonly limits?: Limits;
}

export interface MigrationResult {
  readonly template: JsonObject | undefined;
  readonly applied: readonly AppliedMigration[];
  readonly diagnostics: readonly Diagnostic[];
}

const MAX_STEPS = 64;
const VERSION_POINTER = '/schemaVersion';
const BUILT_IN = createMigrationRegistry([
  { from: '1.0.0', to: '1.1.0', apply: (template) => template },
]);

function failure(diagnostic: Diagnostic): MigrationResult {
  return { template: undefined, applied: [], diagnostics: [diagnostic] };
}

function error(code: Diagnostic['code'], message: string, path = VERSION_POINTER): MigrationResult {
  return failure(createDiagnostic(code, 'error', message, path));
}

export function migrate(input: unknown, options: MigrateOptions = {}): MigrationResult {
  const limits = options.limits ?? DEFAULT_LIMITS;
  const registry = options.registry ?? BUILT_IN;
  const targetText = options.target ?? TEMPLATE_SCHEMA_VERSION;
  const target = parseVersion(targetText);
  if (target === undefined)
    return error('INVALID_VERSION', `invalid target version "${targetText}"`, '');
  const problems = scanJson(input, limits, false);
  if (problems.length > 0) return { template: undefined, applied: [], diagnostics: problems };
  if (!isPlainObject(input) || !isJsonValue(input)) {
    return error('INVALID_JSON_VALUE', 'a template must be a JSON object', '');
  }
  const declared = input['schemaVersion'];
  const version = parseVersion(declared);
  if (version === undefined) {
    return error('INVALID_VERSION', 'schemaVersion must be a version such as "1.0.0"');
  }
  if (version.major > target.major) {
    return error(
      'UNSUPPORTED_VERSION',
      `schema version ${formatVersion(version)} is newer than the supported ${targetText}`,
    );
  }
  const diagnostics: Diagnostic[] = [];
  let current = cloneObject(input);
  if (compareVersions(version, target) === 0)
    return { template: current, applied: [], diagnostics };
  if (compareVersions(version, target) > 0) {
    diagnostics.push(
      createDiagnostic(
        'NEWER_VERSION',
        'warning',
        `schema version ${formatVersion(version)} is newer than ${targetText}; unknown fields will fail validation`,
        VERSION_POINTER,
      ),
    );
    return { template: current, applied: [], diagnostics };
  }
  const applied: AppliedMigration[] = [];
  let at = formatVersion(version);
  while (at !== targetText) {
    const step = registry.from(at) ?? BUILT_IN.from(at);
    const stepTarget = step === undefined ? undefined : parseVersion(step.to);
    if (step === undefined || stepTarget === undefined || compareVersions(stepTarget, target) > 0) {
      return error('MIGRATION_GAP', `no migration path from ${at} to ${targetText}`);
    }
    if (applied.length >= MAX_STEPS) {
      return error(
        'MIGRATION_GAP',
        `more than ${String(MAX_STEPS)} migration steps from ${formatVersion(version)}`,
      );
    }
    let produced: unknown;
    try {
      produced = step.apply(current);
    } catch {
      return error('MIGRATION_FAILED', `migration ${step.from} to ${step.to} failed`, '');
    }
    if (
      scanJson(produced, limits, false).length > 0 ||
      !isPlainObject(produced) ||
      !isJsonValue(produced)
    ) {
      return error(
        'MIGRATION_FAILED',
        `migration ${step.from} to ${step.to} produced an invalid template`,
        '',
      );
    }
    current = cloneObject(produced);
    Object.defineProperty(current, 'schemaVersion', {
      value: step.to,
      enumerable: true,
      writable: true,
      configurable: true,
    });
    applied.push({ from: step.from, to: step.to });
    at = step.to;
  }
  return { template: current, applied, diagnostics };
}

function cloneObject(value: JsonObject): JsonObject {
  const copy = cloneJson(value);
  return isPlainObject(copy) && isJsonValue(copy) ? copy : {};
}
