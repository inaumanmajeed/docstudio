import { createMigrationRegistry, migrate } from '../../../src/core/index.js';

export function run(): { applied: number; schemaVersion: unknown } {
  const registry = createMigrationRegistry([
    {
      from: '0.9.0',
      to: '1.0.0',
      apply: (template) => ({ ...template, schemaVersion: '1.0.0', name: 'Migrated' }),
    },
  ]);
  const result = migrate({ schemaVersion: '0.9.0', body: [] }, { registry });
  return { applied: result.applied.length, schemaVersion: result.template?.['schemaVersion'] };
}
