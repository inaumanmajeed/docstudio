import { describe, expect, it } from 'vitest';
import { createMigrationRegistry, type JsonObject } from '../core/index.js';
import { isPending, prepareTemplate } from './migration.js';

const REGISTRY = createMigrationRegistry([
  {
    from: '0.8.0',
    to: '0.9.0',
    apply: (input: JsonObject): JsonObject => ({ ...input, description: 'step one' }),
  },
  {
    from: '0.9.0',
    to: '1.0.0',
    apply: (input: JsonObject): JsonObject => ({ ...input, name: 'Migrated' }),
  },
]);

const CURRENT = { schemaVersion: '1.0.0', body: [] };

describe('prepareTemplate', () => {
  it('leaves a current template unchanged', () => {
    const outcome = prepareTemplate(CURRENT, REGISTRY);
    expect(outcome).toMatchObject({ status: 'current', applied: [] });
    expect(outcome.document).toEqual(CURRENT);
  });

  it('treats the schema 1.1.0 identity step as current and keeps the 1.0.0 document', () => {
    const outcome = prepareTemplate(CURRENT, undefined);
    expect(outcome).toMatchObject({ status: 'current', applied: [] });
    expect(outcome.document).toBe(outcome.original);
    expect(isPending(outcome, CURRENT)).toBe(false);
  });

  it('keeps a same-major migration that changes content pending', () => {
    const rewriting = createMigrationRegistry([
      {
        from: '1.0.0',
        to: '1.1.0',
        apply: (input: JsonObject): JsonObject => ({ ...input, name: 'Rewritten' }),
      },
    ]);
    const outcome = prepareTemplate(CURRENT, rewriting);
    expect(outcome.status).toBe('migrated');
    expect(outcome.document).toMatchObject({ schemaVersion: '1.1.0', name: 'Rewritten' });
  });

  it('applies a chain, keeps the original and lists the steps', () => {
    const old = Object.freeze({ schemaVersion: '0.8.0', body: [] });
    const outcome = prepareTemplate(old, REGISTRY);
    expect(outcome.status).toBe('migrated');
    expect(outcome.applied).toEqual([
      { from: '0.8.0', to: '0.9.0' },
      { from: '0.9.0', to: '1.0.0' },
      { from: '1.0.0', to: '1.1.0' },
    ]);
    expect(outcome.document).toEqual({
      schemaVersion: '1.1.0',
      body: [],
      description: 'step one',
      name: 'Migrated',
    });
    expect(outcome.original).toEqual(old);
    expect(prepareTemplate(outcome.document, REGISTRY).status).toBe('current');
  });

  it('reports a gap, a newer major, a throwing migration and a migration that makes an invalid template', () => {
    expect(prepareTemplate({ schemaVersion: '0.5.0', body: [] }, REGISTRY)).toMatchObject({
      status: 'failed',
    });
    expect(
      prepareTemplate({ schemaVersion: '0.5.0', body: [] }, REGISTRY).diagnostics.map(
        (d) => d.code,
      ),
    ).toContain('MIGRATION_GAP');
    expect(
      prepareTemplate({ schemaVersion: '2.0.0', body: [] }, REGISTRY).diagnostics.map(
        (d) => d.code,
      ),
    ).toContain('UNSUPPORTED_VERSION');
    const throwing = createMigrationRegistry([
      {
        from: '0.9.0',
        to: '1.0.0',
        apply: (): JsonObject => {
          throw new Error('boom');
        },
      },
    ]);
    const failed = prepareTemplate({ schemaVersion: '0.9.0', body: [] }, throwing);
    expect(failed.status).toBe('failed');
    expect(failed.diagnostics.map((d) => d.code)).toContain('MIGRATION_FAILED');
    expect(JSON.stringify(failed.diagnostics)).not.toContain('boom');
    const invalid = createMigrationRegistry([
      {
        from: '0.9.0',
        to: '1.0.0',
        apply: (input: JsonObject): JsonObject => ({ ...input, body: 'nope' }),
      },
    ]);
    expect(prepareTemplate({ schemaVersion: '0.9.0', body: [] }, invalid).status).toBe('failed');
  });

  it('refuses input that is not JSON and tells whether the original is still open', () => {
    expect(
      prepareTemplate(
        {
          fn() {
            return 1;
          },
        },
        REGISTRY,
      ).status,
    ).toBe('failed');
    const outcome = prepareTemplate({ schemaVersion: '0.9.0', body: [] }, REGISTRY);
    expect(isPending(outcome, outcome.original)).toBe(true);
    expect(isPending(outcome, outcome.document)).toBe(false);
    expect(isPending(undefined, outcome.original)).toBe(false);
    expect(isPending(prepareTemplate(CURRENT, REGISTRY), CURRENT)).toBe(false);
  });
});
