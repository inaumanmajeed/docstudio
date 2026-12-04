import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cloneJson } from '../clone.js';
import { isJsonValue, isPlainObject, type JsonObject, type JsonValue } from '../json.js';
import { normalizeLimits } from '../limits.js';
import { validateTemplate } from '../validation/template.js';
import { migrate } from './migrate.js';
import {
  deepFreeze,
  legacyTemplate,
  TEST_MIGRATIONS,
  TEXT_TO_CONTENT,
} from './migrations.fixture.js';
import { createMigrationRegistry } from './registry.js';
import { compareVersions, formatVersion, parseVersion } from './version.js';

const registry = createMigrationRegistry(TEST_MIGRATIONS);

describe('versions', () => {
  it('parses strict versions and rejects everything else', () => {
    expect(parseVersion('1.2.3')).toEqual({ major: 1, minor: 2, patch: 3 });
    expect(parseVersion('0.0.0')).toEqual({ major: 0, minor: 0, patch: 0 });
    for (const bad of [
      '1.2',
      '1.2.3.4',
      '01.2.3',
      '1.2.3-beta',
      'v1.2.3',
      '1.2.x',
      '',
      ' 1.2.3',
      '1234567.0.0',
      1,
      null,
      undefined,
      {},
      ['1.0.0'],
    ]) {
      expect(parseVersion(bad)).toBeUndefined();
    }
  });
  it('orders and formats versions', () => {
    const v = (text: string) => {
      const parsed = parseVersion(text);
      if (parsed === undefined) throw new Error(text);
      return parsed;
    };
    expect(compareVersions(v('1.0.0'), v('1.0.0'))).toBe(0);
    expect(compareVersions(v('1.0.1'), v('1.0.0'))).toBeGreaterThan(0);
    expect(compareVersions(v('1.9.9'), v('2.0.0'))).toBeLessThan(0);
    expect(compareVersions(v('1.10.0'), v('1.9.0'))).toBeGreaterThan(0);
    expect(formatVersion(v('3.4.5'))).toBe('3.4.5');
  });
});

describe('registry', () => {
  it('registers by source version and rejects duplicates and bad ranges', () => {
    const empty = createMigrationRegistry();
    expect(empty.register(TEXT_TO_CONTENT)).toBeUndefined();
    expect(empty.register(TEXT_TO_CONTENT)?.code).toBe('DUPLICATE_REGISTRATION');
    for (const [from, to] of [
      ['1.0.0', '1.0.0'],
      ['2.0.0', '1.0.0'],
      ['x', '1.0.0'],
      ['1.0.0', 'y'],
    ]) {
      expect(empty.register({ from: from ?? '', to: to ?? '', apply: (t) => t })?.code).toBe(
        'INVALID_REGISTRATION',
      );
    }
    expect(empty.list()).toHaveLength(1);
    expect(empty.from('0.8.0')?.to).toBe('0.9.0');
    expect(empty.from('constructor')).toBeUndefined();
  });
});

describe('migrate', () => {
  it('runs the chain, stamps versions and yields a valid template', () => {
    const result = migrate(legacyTemplate(), { registry });
    expect(result.diagnostics).toEqual([]);
    expect(result.applied).toEqual([
      { from: '0.8.0', to: '0.9.0' },
      { from: '0.9.0', to: '1.0.0' },
      { from: '1.0.0', to: '1.1.0' },
    ]);
    expect(result.template).toEqual({
      schemaVersion: '1.1.0',
      name: 'Legacy invoice',
      body: [
        { id: 'a', type: 'text', content: ['Hello'] },
        {
          id: 'g',
          type: 'stack',
          children: [
            { id: 'b', type: 'text', content: ['Nested'] },
            { id: 'c', type: 'divider' },
          ],
        },
      ],
    });
    expect(validateTemplate(result.template).valid).toBe(true);
  });
  it('starts mid-chain and returns a current template unchanged', () => {
    const middle = { schemaVersion: '0.9.0', title: 'T', body: [] };
    expect(migrate(middle, { registry }).applied).toEqual([
      { from: '0.9.0', to: '1.0.0' },
      { from: '1.0.0', to: '1.1.0' },
    ]);
    const current = { schemaVersion: '1.1.0', body: [] };
    const result = migrate(current, { registry });
    expect(result).toEqual({ template: current, applied: [], diagnostics: [] });
    expect(result.template).not.toBe(current);
  });
  it('never mutates its input, even a deeply frozen one', () => {
    const input = deepFreeze(legacyTemplate());
    const before = JSON.stringify(input);
    expect(migrate(input, { registry }).template).toBeDefined();
    expect(JSON.stringify(input)).toBe(before);
  });
  it('is idempotent', () => {
    const once = migrate(legacyTemplate(), { registry });
    const twice = migrate(once.template, { registry });
    expect(twice.template).toEqual(once.template);
    expect(twice.applied).toEqual([]);
  });
  it('rejects a future major version', () => {
    const result = migrate({ schemaVersion: '2.0.0', body: [] }, { registry });
    expect(result.template).toBeUndefined();
    expect(result.diagnostics).toEqual([
      {
        code: 'UNSUPPORTED_VERSION',
        severity: 'error',
        message: 'schema version 2.0.0 is newer than the supported 1.1.0',
        path: '/schemaVersion',
      },
    ]);
  });
  it('accepts a newer minor of the same major with a warning', () => {
    const result = migrate({ schemaVersion: '1.3.0', body: [] }, { registry });
    expect(result.template).toBeDefined();
    expect(result.diagnostics[0]).toMatchObject({ code: 'NEWER_VERSION', severity: 'warning' });
    expect(result.applied).toEqual([]);
  });
  it('reports a gap when no path reaches the target', () => {
    const result = migrate({ schemaVersion: '0.5.0', body: [] }, { registry });
    expect(result.template).toBeUndefined();
    expect(result.diagnostics[0]).toMatchObject({ code: 'MIGRATION_GAP', path: '/schemaVersion' });
    expect(
      migrate(
        { schemaVersion: '0.9.0', body: [] },
        { registry: createMigrationRegistry([TEXT_TO_CONTENT]) },
      ).diagnostics[0]?.code,
    ).toBe('MIGRATION_GAP');
    expect(migrate({ schemaVersion: '0.8.0', body: [] }).diagnostics[0]?.code).toBe(
      'MIGRATION_GAP',
    );
  });
  it('does not step past the target', () => {
    const overshoot = createMigrationRegistry([{ from: '0.9.0', to: '1.5.0', apply: (t) => t }]);
    expect(
      migrate({ schemaVersion: '0.9.0', body: [] }, { registry: overshoot }).diagnostics[0]?.code,
    ).toBe('MIGRATION_GAP');
  });
  it('supports an explicit target', () => {
    const result = migrate(legacyTemplate(), { registry, target: '0.9.0' });
    expect(result.applied).toEqual([{ from: '0.8.0', to: '0.9.0' }]);
    expect(result.template?.['schemaVersion']).toBe('0.9.0');
    expect(migrate(legacyTemplate(), { registry, target: 'bad' }).diagnostics[0]?.code).toBe(
      'INVALID_VERSION',
    );
  });
  it('rejects missing and malformed versions and non-objects', () => {
    for (const bad of [
      { body: [] },
      { schemaVersion: 1 },
      { schemaVersion: '1.0' },
      { schemaVersion: { a: 1 } },
      { schemaVersion: '01.0.0' },
    ]) {
      expect(migrate(bad, { registry }).diagnostics[0]).toMatchObject({
        code: 'INVALID_VERSION',
        severity: 'error',
      });
    }
    for (const bad of [null, 1, 'x', [], undefined, () => 1]) {
      expect(migrate(bad, { registry }).template).toBeUndefined();
    }
  });
  it('turns a throwing migration into MIGRATION_FAILED', () => {
    const throwing = createMigrationRegistry([
      {
        from: '0.9.0',
        to: '1.0.0',
        apply: () => {
          throw new Error('boom');
        },
      },
    ]);
    const result = migrate({ schemaVersion: '0.9.0', body: [] }, { registry: throwing });
    expect(result.template).toBeUndefined();
    expect(result.diagnostics[0]).toMatchObject({ code: 'MIGRATION_FAILED', severity: 'error' });
    expect(JSON.stringify(result.diagnostics)).not.toContain('boom');
  });
  it('rejects a migration that returns values that are not JSON', () => {
    let deep: JsonValue = 1;
    for (let i = 0; i < 300; i += 1) deep = [deep];
    const outputs: JsonObject[] = [{ n: Number.NaN }, { n: Number.POSITIVE_INFINITY }, { deep }];
    for (const output of outputs) {
      const bad = createMigrationRegistry([{ from: '0.9.0', to: '1.0.0', apply: () => output }]);
      expect(
        migrate({ schemaVersion: '0.9.0', body: [] }, { registry: bad }).diagnostics[0]?.code,
      ).toBe('MIGRATION_FAILED');
    }
  });
  it('overrides a version a migration wrote itself', () => {
    const sloppy = createMigrationRegistry([
      { from: '0.9.0', to: '1.0.0', apply: (t) => ({ ...t, schemaVersion: '9.9.9' }) },
    ]);
    expect(
      migrate({ schemaVersion: '0.9.0', body: [] }, { registry: sloppy, target: '1.0.0' })
        .template?.['schemaVersion'],
    ).toBe('1.0.0');
  });
  it('bounds input size and depth', () => {
    const limits = normalizeLimits({ maxJsonDepth: 4 }).limits;
    const deep = { schemaVersion: '1.0.0', body: [[[[[1]]]]] };
    expect(migrate(deep, { limits }).diagnostics[0]?.code).toBe('LIMIT_EXCEEDED');
    let nested: unknown = 1;
    for (let i = 0; i < 50_000; i += 1) nested = [nested];
    expect(migrate({ schemaVersion: '1.0.0', body: nested }).diagnostics[0]?.code).toBe(
      'LIMIT_EXCEEDED',
    );
  });
  it('keeps hostile keys as data and does not pollute prototypes', () => {
    const input: unknown = JSON.parse(
      '{"schemaVersion":"0.9.0","__proto__":{"polluted":true},"constructor":{"x":1},"body":[]}',
    );
    const result = migrate(input, { registry });
    expect(Object.keys(result.template ?? {})).toContain('__proto__');
    expect(Object.getPrototypeOf(result.template)).toBe(Object.prototype);
    expect(Object.hasOwn(Object.prototype, 'polluted')).toBe(false);
    expect('polluted' in {}).toBe(false);
  });
  it('rejects an overly long chain', () => {
    const steps = Array.from({ length: 70 }, (_, i) => ({
      from: `0.${String(i)}.0`,
      to: `0.${String(i + 1)}.0`,
      apply: (t: JsonObject) => t,
    }));
    const long = createMigrationRegistry(steps);
    expect(
      migrate({ schemaVersion: '0.0.0', body: [] }, { registry: long, target: '0.70.0' })
        .diagnostics[0]?.code,
    ).toBe('MIGRATION_GAP');
  });
});

describe('properties', () => {
  const json: fc.Arbitrary<JsonValue> = fc.jsonValue().map((value) => {
    const candidate: unknown = value;
    return isJsonValue(candidate) ? candidate : null;
  });
  const versionText = fc.oneof(
    fc.constantFrom('0.8.0', '0.9.0', '1.0.0', '1.2.0', '2.0.0', '0.1.0', 'x', ''),
    fc.string(),
  );
  const candidate = fc.tuple(
    fc.dictionary(fc.string({ maxLength: 6 }), json, { maxKeys: 4 }),
    versionText,
    fc.boolean(),
  );
  it('never throws, never mutates, and is idempotent for arbitrary objects', () => {
    fc.assert(
      fc.property(candidate, ([fields, version, withVersion]) => {
        const input: JsonObject = withVersion ? { ...fields, schemaVersion: version } : fields;
        const before = JSON.stringify(input);
        const once = migrate(deepFreeze(cloneJsonObject(input)), { registry });
        expect(JSON.stringify(input)).toBe(before);
        if (once.template === undefined) return;
        const twice = migrate(once.template, { registry });
        expect(twice.template).toEqual(once.template);
        expect(twice.applied).toEqual([]);
      }),
      { numRuns: 400 },
    );
  });
});

function cloneJsonObject(value: JsonObject): JsonObject {
  const copy = cloneJson(value);
  return typeof copy === 'object' && copy !== null && !Array.isArray(copy) ? copy : {};
}

describe('cloneJson', () => {
  it('copies deeply and independently', () => {
    const list: JsonValue[] = [1, { b: 'x' }];
    const source: JsonObject = { a: list, c: null };
    const copy = cloneJson(source);
    expect(copy).toEqual(source);
    expect(copy).not.toBe(source);
    list.push(2);
    expect(copy).toEqual({ a: [1, { b: 'x' }], c: null });
  });
  it('clones 100,000-level nesting without overflowing', () => {
    let nested: JsonValue = 1;
    for (let i = 0; i < 100_000; i += 1) nested = [nested];
    expect(Array.isArray(cloneJson(nested))).toBe(true);
  });
  it('preserves an own __proto__ key as data', () => {
    const source: unknown = JSON.parse('{"__proto__":{"x":1}}');
    if (!isJsonValue(source)) throw new Error('not json');
    const copy = cloneJson(source);
    expect(Object.getPrototypeOf(copy)).toBe(Object.prototype);
    expect(isPlainObject(copy) ? Object.keys(copy) : []).toEqual(['__proto__']);
  });
});

describe('built-in migration to schema 1.1.0', () => {
  const v100 = (): JsonObject => ({
    schemaVersion: '1.0.0',
    name: 'Report',
    body: [{ id: 'a', type: 'text', content: ['Hello'] }],
  });
  it('moves a 1.0.0 template to 1.1.0 without changing anything else', () => {
    const result = migrate(v100());
    expect(result.diagnostics).toEqual([]);
    expect(result.applied).toEqual([{ from: '1.0.0', to: '1.1.0' }]);
    expect(result.template).toEqual({ ...v100(), schemaVersion: '1.1.0' });
  });
  it('leaves a 1.1.0 template alone', () => {
    const result = migrate({ ...v100(), schemaVersion: '1.1.0' });
    expect(result.applied).toEqual([]);
    expect(result.template?.['schemaVersion']).toBe('1.1.0');
  });
  it('still applies for hosts that supply their own registry', () => {
    const own = createMigrationRegistry();
    const result = migrate(v100(), { registry: own });
    expect(result.applied).toEqual([{ from: '1.0.0', to: '1.1.0' }]);
  });
  it('continues from a host migration that ends at 1.0.0', () => {
    const result = migrate(legacyTemplate(), { registry });
    expect(result.applied.map((step) => `${step.from}>${step.to}`)).toEqual([
      '0.8.0>0.9.0',
      '0.9.0>1.0.0',
      '1.0.0>1.1.0',
    ]);
    expect(result.template?.['schemaVersion']).toBe('1.1.0');
  });
  it('keeps validating a 1.0.0 template after the migration', () => {
    const migrated = migrate(v100());
    expect(migrated.template).toBeDefined();
    if (migrated.template === undefined) return;
    expect(validateTemplate(migrated.template).valid).toBe(true);
  });
});
