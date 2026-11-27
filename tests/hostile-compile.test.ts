import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { compile, normalizeLimits, type CompileResult } from '../src/core/index.js';

const text = (id: string, ...content: unknown[]): Record<string, unknown> => ({
  id,
  type: 'text',
  content,
});
const template = (
  body: unknown[],
  extra: Record<string, unknown> = {},
): Record<string, unknown> => ({
  schemaVersion: '1.0.0',
  body,
  ...extra,
});
const path = (p: string): unknown => ({ path: p });

function timed(run: () => CompileResult): { result: CompileResult; ms: number } {
  const start = performance.now();
  const result = run();
  return { result, ms: performance.now() - start };
}

function codes(result: CompileResult): string[] {
  return result.diagnostics.map((d) => d.code);
}

describe('hostile templates and data yield diagnostics within time and size limits', () => {
  it('prototype keys in paths and data', () => {
    const data: unknown = JSON.parse(
      '{"__proto__":{"polluted":1},"constructor":{"prototype":{"x":2}},"rows":[{"__proto__":3}]}',
    );
    const body = [
      text(
        'a',
        path('__proto__.polluted'),
        path('constructor.prototype.x'),
        path('rows[0].__proto__'),
        path('a.constructor'),
      ),
    ];
    const { result, ms } = timed(() => compile({ template: template(body), data }));
    expect(codes(result)).toContain('UNSAFE_PATH');
    expect(result.tree).toBeUndefined();
    expect(Object.hasOwn(Object.prototype, 'polluted')).toBe(false);
    expect(Object.hasOwn(Object.prototype, 'x')).toBe(false);
    expect(ms).toBeLessThan(3000);
  });
  it('prototype names as ids, styles, formatters and component refs', () => {
    for (const bad of ['__proto__', 'constructor', 'prototype']) {
      const body = [
        { ...text(bad, 'x'), styleRef: bad },
        { id: 'f', type: 'text', content: [{ fn: 'format', args: [bad, 1] }] },
      ];
      const result = compile({ template: template(body), data: {} });
      expect(result.tree === undefined || result.ok || result.diagnostics.length > 0).toBe(true);
      expect(Object.keys(Object.prototype)).toEqual([]);
    }
    expect(
      compile({
        template: template([{ id: 'c', type: 'component', ref: '__proto__@1.0.0' }]),
        data: {},
      }).tree,
    ).toBeUndefined();
  });
  it('10,000 levels of nesting in the template and in the data', () => {
    let node: Record<string, unknown> = text('leaf', 'x');
    for (let i = 0; i < 10_000; i += 1)
      node = { id: `s${String(i)}`, type: 'stack', children: [node] };
    const deepTemplate = timed(() => compile({ template: template([node]), data: {} }));
    expect(codes(deepTemplate.result)).toContain('LIMIT_EXCEEDED');
    expect(deepTemplate.result.tree).toBeUndefined();
    let nested: unknown = 1;
    for (let i = 0; i < 10_000; i += 1) nested = [nested];
    const deepData = timed(() =>
      compile({ template: template([text('t', path('a'))]), data: nested }),
    );
    expect(codes(deepData.result)).toContain('LIMIT_EXCEEDED');
    expect(Math.max(deepTemplate.ms, deepData.ms)).toBeLessThan(3000);
  });
  it('oversized strings, arrays and node counts', () => {
    const bigString = timed(() =>
      compile({ template: template([text('t', path('s'))]), data: { s: 'x'.repeat(1_500_000) } }),
    );
    expect(codes(bigString.result)).toContain('LIMIT_EXCEEDED');
    const bigArray = timed(() =>
      compile({
        template: template([text('t', path('a'))]),
        data: { a: new Array<number>(1_100_000).fill(1) },
      }),
    );
    expect(codes(bigArray.result)).toContain('LIMIT_EXCEEDED');
    const manyNodes = timed(() =>
      compile({
        template: template(Array.from({ length: 6000 }, (_, i) => text(`n${String(i)}`, 'x'))),
        data: {},
      }),
    );
    expect(codes(manyNodes.result)).toContain('LIMIT_EXCEEDED');
    expect(Math.max(bigString.ms, bigArray.ms, manyNodes.ms)).toBeLessThan(5000);
  });
  it('multiplying repeaters are stopped by the output budget', () => {
    const limits = normalizeLimits({ maxJsonNodes: 50_000 }).limits;
    const inner = new Array<number>(200).fill(1);
    const data = { rows: new Array<number[]>(200).fill(inner) };
    const body = [
      {
        id: 'outer',
        type: 'repeater',
        source: path('rows'),
        children: [
          {
            id: 'in',
            type: 'repeater',
            source: path('$parent.rows[0]'),
            children: [text('a', 'x'), text('b', 'y'), text('c', 'z')],
          },
        ],
      },
    ];
    const { result, ms } = timed(() => compile({ template: template(body), data, limits }));
    expect(codes(result).filter((c) => c === 'LIMIT_EXCEEDED')).toHaveLength(1);
    expect(result.ok).toBe(false);
    expect(ms).toBeLessThan(5000);
  });
  it('expression bombs: depth, argument count and unknown functions', () => {
    let deep: unknown = 1;
    for (let i = 0; i < 5000; i += 1) deep = { fn: 'add', args: [deep, 1] };
    const bomb = timed(() => compile({ template: template([text('t', deep)]), data: {} }));
    expect(bomb.result.tree).toBeUndefined();
    const wide = compile({
      template: template([text('t', { fn: 'add', args: new Array<number>(500).fill(1) })]),
      data: {},
    });
    expect(wide.tree).toBeUndefined();
    const unknown = compile({
      template: template([
        text('t', { fn: 'eval', args: ['1+1'] }),
        text('u', { fn: 'constructor', args: [] }),
      ]),
      data: {},
    });
    expect(codes(unknown)).toContain('UNKNOWN_FUNCTION');
    expect(bomb.ms).toBeLessThan(3000);
  });
  it('a long evaluation is aborted by the step limit', () => {
    const limits = normalizeLimits({ maxEvaluationSteps: 1000 }).limits;
    const heavy = {
      fn: 'sum',
      args: [path('values')],
      of: { fn: 'add', args: [path('$index'), 1] },
    };
    const result = compile({
      template: template([text('t', heavy)]),
      data: { values: new Array<number>(5000).fill(1) },
      limits,
      config: { missingData: 'blank' },
    });
    expect(codes(result)).toContain('LIMIT_EXCEEDED');
    expect(result.ok).toBe(false);
  });
  it('duplicate ids, unknown component types and hostile styles', () => {
    expect(codes(compile({ template: template([text('a'), text('a')]), data: {} }))).toContain(
      'DUPLICATE_ID',
    );
    expect(codes(compile({ template: template([{ id: 'a', type: 'evil' }]), data: {} }))).toContain(
      'SCHEMA_VIOLATION',
    );
    const config = {
      tokens: {
        c: 'red; background: url(https://evil.example/x)',
        f: "x'; } body { display:none",
        n: '1e999',
      },
    };
    const body = [
      {
        ...text('a', 'x'),
        style: { color: { token: 'c' }, fontFamily: { token: 'f' }, fontSize: { token: 'n' } },
      },
    ];
    const result = compile({ template: template(body), data: {}, config });
    const json = JSON.stringify(result.tree);
    expect(codes(result)).toContain('INVALID_STYLE_VALUE');
    for (const forbidden of ['url(', 'evil.example', 'display:none', '};'])
      expect(json).not.toContain(forbidden);
    const direct = compile({
      template: template([{ ...text('a', 'x'), style: { color: 'url(javascript:alert(1))' } }]),
      data: {},
    });
    expect(direct.tree === undefined || !JSON.stringify(direct.tree).includes('javascript')).toBe(
      true,
    );
  });
  it('markup in data stays as text', () => {
    const payload = '<script>alert(1)</script><img src=x onerror=alert(1)>';
    const result = compile({ template: template([text('t', path('p'))]), data: { p: payload } });
    const node = result.tree?.body[0];
    expect(node?.kind === 'text' ? node.runs : []).toEqual([{ text: payload, bound: true }]);
  });
});

describe('arbitrary JSON never makes compile throw', () => {
  it('as template, data and configuration', () => {
    fc.assert(
      fc.property(
        fc.jsonValue(),
        fc.jsonValue(),
        fc.jsonValue(),
        (anyTemplate, anyData, anyConfig) => {
          const result = compile({
            template: anyTemplate,
            data: anyData,
            config: Object.assign({}, anyConfig),
          });
          expect(Array.isArray(result.diagnostics)).toBe(true);
          expect(result.ok).toBe(
            result.tree !== undefined && !result.diagnostics.some((d) => d.severity === 'error'),
          );
        },
      ),
      { numRuns: 500 },
    );
  });
  it('as the output of mutated valid templates', () => {
    const base = template([
      text('a', path('x')),
      { id: 'r', type: 'repeater', source: path('rows'), children: [text('b', path('$index'))] },
    ]);
    const mutate = (value: unknown, seed: number): unknown => {
      const text = JSON.stringify(value);
      const index = seed % text.length;
      const swaps = ['null', '"x"', '[]', '{}', '-1', '1e999', '{"path":"__proto__"}'];
      const start = text.indexOf(':', index);
      if (start < 0) return value;
      const end = Math.min(text.length, start + 1 + (seed % 7));
      try {
        const mutated: unknown = JSON.parse(
          text.slice(0, start + 1) + (swaps[seed % swaps.length] ?? 'null') + text.slice(end),
        );
        return mutated;
      } catch {
        return value;
      }
    };
    fc.assert(
      fc.property(fc.nat(100_000), (seed) => {
        const result = compile({ template: mutate(base, seed), data: { x: 1, rows: [1, 2] } });
        expect(Array.isArray(result.diagnostics)).toBe(true);
      }),
      { numRuns: 500 },
    );
  });
});
