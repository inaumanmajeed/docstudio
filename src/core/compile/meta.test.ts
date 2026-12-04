import { describe, expect, it } from 'vitest';
import { hashTemplate } from '../hash.js';
import { normalizeLimits } from '../limits.js';
import type { ComponentStore } from '../composite/types.js';
import { compile } from './compile.js';

const text = (id: string, ...content: unknown[]): Record<string, unknown> => ({
  id,
  type: 'text',
  content,
});
const path = (p: string, fallback?: unknown): unknown =>
  fallback === undefined ? { path: p } : { path: p, fallback };
const template = {
  schemaVersion: '1.0.0',
  body: [
    text('t', 'Hello ', path('name'), path('nothing', 'n/a')),
    {
      id: 'tb',
      type: 'table',
      source: path('rows'),
      columns: [
        { id: 'a', header: 'A', cell: path('a') },
        { id: 'b', header: 'B', cell: path('b') },
      ],
    },
  ],
};
const data = {
  name: 'Ada',
  rows: [
    { a: 1, b: 2 },
    { a: 3, b: 4 },
    { a: 5, b: 6 },
  ],
};

describe('metadata', () => {
  it('reports versions, hashes, statistics and diagnostic counts', () => {
    const result = compile({ template, data, config: { missingData: 'warn' } });
    expect(result.meta).toMatchObject({
      rdtVersion: '1',
      schemaVersion: '1.1.0',
      migrations: [{ from: '1.0.0', to: '1.1.0' }],
      components: [],
      stats: { nodes: 2, tableRows: 3, cells: 6, textRuns: 2 },
      errors: 0,
      warnings: 0,
    });
    for (const hash of [
      result.meta?.templateHash,
      result.meta?.configHash,
      result.meta?.treeHash,
    ]) {
      expect(hash).toMatch(/^sha256:[0-9a-f]{64}$/);
    }
    expect(result.meta?.dataHash).toBeUndefined();
    const warned = compile({
      template: { ...template, body: [text('x', path('zzz'))] },
      data,
      config: { missingData: 'warn' },
    });
    expect(warned.meta).toMatchObject({ errors: 0, warnings: 1 });
  });
  it('has no meta or trace when the pipeline fails early', () => {
    const failed = compile({
      template: { schemaVersion: '9.0.0', body: [] },
      data: {},
      trace: true,
    });
    expect(failed.meta).toBeUndefined();
    expect(failed.trace).toBeUndefined();
  });
  it('keeps the template hash independent of key order and data', () => {
    const reordered = { body: template.body, schemaVersion: '1.0.0' };
    const a = compile({ template, data });
    const b = compile({ template: reordered, data: { other: 1 } });
    expect(a.meta?.templateHash).toBe(b.meta?.templateHash);
    expect(a.meta?.templateHash).toBe(hashTemplate({ ...template, schemaVersion: '1.1.0' }));
    expect(a.meta?.treeHash).not.toBe(b.meta?.treeHash);
  });
  it('changes the tree hash with data and the config hash with configuration only', () => {
    const base = compile({ template, data });
    const changedData = compile({ template, data: { ...data, name: 'Grace' } });
    const changedConfig = compile({ template, data, config: { locale: 'ar' } });
    expect(changedData.meta?.treeHash).not.toBe(base.meta?.treeHash);
    expect(changedData.meta?.configHash).toBe(base.meta?.configHash);
    expect(changedConfig.meta?.templateHash).toBe(base.meta?.templateHash);
    expect(changedConfig.meta?.configHash).not.toBe(base.meta?.configHash);
    expect(changedConfig.meta?.treeHash).not.toBe(base.meta?.treeHash);
  });
  it('is identical across 100 runs', () => {
    const outputs = new Set<string>();
    for (let i = 0; i < 100; i += 1) outputs.add(JSON.stringify(compile({ template, data }).meta));
    expect(outputs.size).toBe(1);
  });
  it('makes the data hash opt-in and the tree hash optional', () => {
    const hashed = compile({ template, data, hash: { data: true, tree: false } });
    expect(hashed.meta?.dataHash).toMatch(/^sha256:/);
    expect(hashed.meta?.treeHash).toBeUndefined();
    expect(hashed.meta?.dataHash).toBe(hashTemplate(data));
    expect(
      compile({ template, data: { ...data, name: 'X' }, hash: { data: true } }).meta?.dataHash,
    ).not.toBe(hashed.meta?.dataHash);
  });
  it('records applied migrations and component locks', () => {
    const card = { schemaVersion: '1.0.0', body: [text('c', 'card')] };
    const store: ComponentStore = {
      get: (name) => (name === 'card' ? { template: card } : undefined),
    };
    const host = {
      schemaVersion: '1.0.0',
      imports: [{ alias: 'card', ref: 'card@1.0.0' }],
      body: [{ id: 'k', type: 'component', ref: 'card@1.0.0' }],
    };
    const first = compile({ template: host, data: {}, components: store });
    expect(first.meta?.components).toEqual([
      expect.objectContaining({
        ref: 'card@1.0.0',
        hash: hashTemplate({ ...card, schemaVersion: '1.1.0' }),
      }),
    ]);
    const changed: ComponentStore = {
      get: () => ({ template: { schemaVersion: '1.0.0', body: [text('c', 'other')] } }),
    };
    expect(
      compile({ template: host, data: {}, components: changed }).meta?.components[0]?.hash,
    ).not.toBe(first.meta?.components[0]?.hash);
  });
  it('hashTemplate returns undefined for non-JSON and never throws', () => {
    for (const bad of [undefined, () => 1, { a: Number.NaN }, { a: undefined }, 10n]) {
      expect(hashTemplate(bad)).toBeUndefined();
    }
    expect(hashTemplate({ b: 1, a: 2 })).toBe(hashTemplate({ a: 2, b: 1 }));
    expect(hashTemplate(normalizeLimits)).toBeUndefined();
  });
});

describe('trace', () => {
  it('is absent by default and does not change the tree or diagnostics', () => {
    const quiet = compile({ template, data, config: { missingData: 'warn' } });
    const traced = compile({ template, data, config: { missingData: 'warn' }, trace: true });
    expect(quiet.trace).toBeUndefined();
    expect(JSON.stringify(traced.tree)).toBe(JSON.stringify(quiet.tree));
    expect(traced.diagnostics).toEqual(quiet.diagnostics);
    expect(traced.meta).toEqual(quiet.meta);
  });
  it('lists every binding with pointer, state, fallback use and outcome', () => {
    const result = compile({ template, data, trace: true });
    const entries = result.trace?.entries ?? [];
    expect(entries.find((e) => e.pointer === '/body/0/content/1')).toMatchObject({
      label: 'name',
      kind: 'path',
      valueType: 'string',
      state: 'present',
      usedFallback: false,
      outcome: 'value',
    });
    expect(entries.find((e) => e.pointer === '/body/0/content/2')).toMatchObject({
      label: 'nothing',
      state: 'present',
      usedFallback: true,
      outcome: 'value',
    });
    expect(entries.some((e) => e.pointer === '/body/1/source' && e.valueType === 'array')).toBe(
      true,
    );
    expect(entries.filter((e) => e.pointer === '/body/1/columns/0/cell')).toHaveLength(3);
    expect(result.trace?.truncated).toBe(false);
  });
  it('caps entries with a truncation flag', () => {
    const limits = normalizeLimits({ maxTraceEntries: 5 }).limits;
    const result = compile({ template, data, trace: true, limits });
    expect(result.trace?.entries).toHaveLength(5);
    expect(result.trace?.truncated).toBe(true);
  });
});
