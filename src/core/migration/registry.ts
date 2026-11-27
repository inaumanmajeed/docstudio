import { createDiagnostic, type Diagnostic } from '../diagnostics.js';
import type { JsonObject } from '../json.js';
import { compareVersions, parseVersion } from './version.js';

export interface Migration {
  readonly from: string;
  readonly to: string;
  readonly apply: (template: JsonObject) => JsonObject;
}

export interface MigrationRegistry {
  register(migration: Migration): Diagnostic | undefined;
  from(version: string): Migration | undefined;
  list(): readonly Migration[];
}

export function createMigrationRegistry(initial: readonly Migration[] = []): MigrationRegistry {
  const byFrom = new Map<string, Migration>();
  const registry: MigrationRegistry = {
    register(migration): Diagnostic | undefined {
      const from = parseVersion(migration.from);
      const to = parseVersion(migration.to);
      if (from === undefined || to === undefined || compareVersions(from, to) >= 0) {
        return createDiagnostic(
          'INVALID_REGISTRATION',
          'error',
          `migration ${migration.from} to ${migration.to} must go from a version to a higher one`,
          '',
        );
      }
      if (byFrom.has(migration.from)) {
        return createDiagnostic(
          'DUPLICATE_REGISTRATION',
          'error',
          `a migration from ${migration.from} is already registered`,
          '',
        );
      }
      byFrom.set(migration.from, Object.freeze({ ...migration }));
      return undefined;
    },
    from: (version) => byFrom.get(version),
    list: () => [...byFrom.values()],
  };
  for (const migration of initial) registry.register(migration);
  return registry;
}
