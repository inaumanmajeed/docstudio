import { describe, expect, it } from 'vitest';
import { validateTemplateStructure } from './structure.js';
import { validateTemplate } from './template.js';

const minimal: { schemaVersion: string; body: unknown[] } = { schemaVersion: '1.0.0', body: [] };

function timed(input: unknown): { valid: boolean; codes: string[]; ms: number } {
  const started = performance.now();
  const result = validateTemplateStructure(input);
  return {
    valid: result.valid,
    codes: result.diagnostics.map((d) => d.code),
    ms: performance.now() - started,
  };
}

function expectRejectedQuickly(input: unknown, code?: string, budgetMs = 1000): void {
  const outcome = timed(input);
  expect(outcome.valid).toBe(false);
  expect(outcome.ms).toBeLessThan(budgetMs);
  if (code !== undefined) expect(outcome.codes).toContain(code);
}

describe('hostile template corpus', () => {
  it('rejects prototype keys anywhere without polluting anything', () => {
    for (const text of [
      '{"__proto__":{"polluted":1},"schemaVersion":"1.0.0","body":[]}',
      '{"schemaVersion":"1.0.0","body":[{"id":"a","type":"divider","__proto__":{"x":1}}]}',
      '{"schemaVersion":"1.0.0","body":[{"id":"a","type":"divider","constructor":{"prototype":{"x":1}}}]}',
      '{"schemaVersion":"1.0.0","body":[],"prototype":1}',
    ]) {
      const parsed: unknown = JSON.parse(text);
      expectRejectedQuickly(parsed, 'SCHEMA_VIOLATION');
    }
    expect(Object.keys(Object.prototype)).toEqual([]);
    expect(Reflect.has({}, 'polluted')).toBe(false);
  });
  it('accepts an own __proto__ key only inside open maps', () => {
    const props: unknown = JSON.parse('{"__proto__":{"x":1},"pname":"v"}');
    const result = validateTemplateStructure({
      ...minimal,
      body: [{ id: 'a', type: 'component', ref: 'card@1.0.0', props }],
    });
    expect(result.valid).toBe(true);
    expect(Object.keys(Object.prototype)).toEqual([]);
  });
  it('reports 10,000 levels of nesting as a limit problem, quickly', () => {
    let arrays: unknown = 1;
    let objects: unknown = 1;
    for (let i = 0; i < 10_000; i += 1) {
      arrays = [arrays];
      objects = { children: objects };
    }
    expectRejectedQuickly({ ...minimal, body: arrays }, 'LIMIT_EXCEEDED');
    expectRejectedQuickly({ ...minimal, body: [objects] }, 'LIMIT_EXCEEDED');
  });
  it('validates a deep but legal nesting of nodes', () => {
    let node: Record<string, unknown> = { id: 'leaf', type: 'divider' };
    for (let i = 0; i < 50; i += 1) node = { id: `s${String(i)}`, type: 'stack', children: [node] };
    const outcome = timed({ ...minimal, body: [node] });
    expect(outcome.valid).toBe(true);
    expect(outcome.ms).toBeLessThan(1000);
  });
  it('rejects oversized arrays, strings and objects', () => {
    expectRejectedQuickly(
      { ...minimal, body: new Array<number>(1_000_001).fill(0) },
      'LIMIT_EXCEEDED',
    );
    expectRejectedQuickly({ ...minimal, name: 'x'.repeat(2_000_000) }, 'LIMIT_EXCEEDED');
    const wide: Record<string, number> = {};
    for (let i = 0; i < 10_001; i += 1) wide[`k${String(i)}`] = i;
    expectRejectedQuickly({ ...minimal, styles: wide }, 'LIMIT_EXCEEDED');
  });
  it('rejects schema-level size violations quickly', () => {
    const nodes = Array.from({ length: 10_001 }, (_, i) => ({
      id: `n${String(i)}`,
      type: 'divider',
    }));
    expectRejectedQuickly({ ...minimal, body: nodes }, 'LIMIT_EXCEEDED');
    const atLimit = nodes.slice(0, 5_000);
    const accepted = timed({ ...minimal, body: atLimit });
    expect(accepted.valid).toBe(true);
    expect(accepted.ms).toBeLessThan(3000);
    expectRejectedQuickly(
      { ...minimal, body: [...atLimit.slice(1), { id: 'bad', type: 'bogus' }] },
      'SCHEMA_VIOLATION',
      3000,
    );
    expectRejectedQuickly({ ...minimal, name: 'x'.repeat(500_000) }, 'SCHEMA_VIOLATION');
    expectRejectedQuickly(
      { ...minimal, body: [{ id: 'a'.repeat(1_000_000), type: 'divider' }] },
      'SCHEMA_VIOLATION',
    );
  });
  it('rejects non-JSON values of every kind', () => {
    const cyclic: Record<string, unknown> = { schemaVersion: '1.0.0', body: [] };
    cyclic['self'] = cyclic;
    const getter = {
      schemaVersion: '1.0.0',
      body: [],
      get boom(): number {
        throw new Error('no');
      },
    };
    const revocable = Proxy.revocable({}, {});
    revocable.revoke();
    const inputs: unknown[] = [
      { ...minimal, name: undefined },
      { ...minimal, name: () => 1 },
      { ...minimal, name: Symbol('s') },
      { ...minimal, name: 10n },
      { ...minimal, name: Number.NaN },
      { ...minimal, name: Number.POSITIVE_INFINITY },
      { ...minimal, name: new Date(0) },
      { ...minimal, name: new Map() },
      { ...minimal, name: new Uint8Array(4) },
      {
        ...minimal,
        name: new (class Box {
          value = 1;
        })(),
      },
      cyclic,
      getter,
      revocable.proxy,
    ];
    for (const input of inputs) expectRejectedQuickly(input);
  });
  it('accepts a literal image source structurally since src is now a bindable expression', () => {
    const image = (src: string) =>
      validateTemplateStructure({ ...minimal, body: [{ id: 'a', type: 'image', src }] }).valid;
    for (const anyString of [
      'javascript:alert(1)',
      'data:text/html;base64,PHNjcmlwdD4=',
      'file:///etc/passwd',
      'http://example.com/a.png',
      'ftp://example.com/a',
      '',
      '//example.com/a.png',
      'asset:logos/main.png',
      'https://cdn.example.com/a/b.png?v=1',
    ]) {
      expect(image(anyString), anyString).toBe(true);
    }
  });
  it('rejects hostile asset references semantically, with the full pipeline', () => {
    const image = (src: string) =>
      validateTemplate({ ...minimal, body: [{ id: 'a', type: 'image', src }] });
    for (const bad of [
      'javascript:alert(1)',
      'data:text/html;base64,PHNjcmlwdD4=',
      'file:///etc/passwd',
      'http://example.com/a.png',
      'https://exa mple.com/a.png',
      'https://example.com/a.png"onerror="x',
      'ftp://example.com/a',
      '',
      '//example.com/a.png',
    ]) {
      const result = image(bad);
      expect(result.valid, bad).toBe(false);
      expect(
        result.diagnostics.map((d) => d.code),
        bad,
      ).toContain('ASSET_REJECTED');
    }
    expect(image('asset:logos/main.png').valid).toBe(true);
    expect(image('https://cdn.example.com/a/b.png?v=1').valid).toBe(true);
  });
  it('rejects unknown node types, duplicate-looking types and type confusion', () => {
    for (const type of [
      'constructor',
      '__proto__',
      'Text',
      'TEXT',
      'text ',
      'script',
      'iframe',
      5,
      null,
      true,
      ['text'],
      {},
    ]) {
      expectRejectedQuickly(
        { ...minimal, body: [{ id: 'a', type, content: [] }] },
        'SCHEMA_VIOLATION',
      );
    }
  });
  it('handles pathological expression structures without blowing up', () => {
    let expression: unknown = 1;
    for (let i = 0; i < 60; i += 1) expression = { fn: 'add', args: [expression, 1] };
    const outcome = timed({ ...minimal, body: [{ id: 'a', type: 'text', content: [expression] }] });
    expect(outcome.ms).toBeLessThan(1000);
    const wide = { fn: 'add', args: new Array<number>(65).fill(1) };
    expectRejectedQuickly(
      { ...minimal, body: [{ id: 'a', type: 'text', content: [wide] }] },
      'SCHEMA_VIOLATION',
    );
  });
});
