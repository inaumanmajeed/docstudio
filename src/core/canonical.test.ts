import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { canonicalize, canonicalizeTo } from './canonical.js';
import { normalizeLimits } from './limits.js';

function text(value: unknown): string {
  const result = canonicalize(value);
  if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
  return result.text;
}

function referenceCanonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(referenceCanonical).join(',')}]`;
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${referenceCanonical(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function sparse(): unknown[] {
  const holes: unknown[] = new Array<unknown>(3);
  holes[0] = 1;
  holes[2] = 3;
  return holes;
}

describe('canonical JSON output', () => {
  it('sorts object keys by UTF-16 code unit and keeps array order', () => {
    expect(text({ b: 1, a: [3, 1, 2], B: 0, é: 1, z: { y: 1, x: 2 } })).toBe(
      '{"B":0,"a":[3,1,2],"b":1,"z":{"x":2,"y":1},"é":1}',
    );
  });
  it('serializes primitives as JSON does', () => {
    expect(text(null)).toBe('null');
    expect(text(true)).toBe('true');
    expect(text('a"b\\c\n\u0001')).toBe('"a\\"b\\\\c\\n\\u0001"');
    expect(text([1, 2.5, -0, 1e21, 1e-7, 0.1 + 0.2])).toBe(
      '[1,2.5,0,1e+21,1e-7,0.30000000000000004]',
    );
  });
  it('leaves characters above U+001F literal and escapes lone surrogates', () => {
    expect(text(' é😀')).toBe('" é😀"');
    expect(text('\ud800')).toBe('"\\ud800"');
  });
  it('treats an own __proto__ key as an ordinary key', () => {
    const parsed: unknown = JSON.parse('{"__proto__":{"x":1},"a":2}');
    expect(text(parsed)).toBe('{"__proto__":{"x":1},"a":2}');
    expect(Object.keys(Object.prototype)).toEqual([]);
  });
  it('is independent of key insertion order', () => {
    expect(text({ a: 1, b: { c: 2, d: 3 } })).toBe(text({ b: { d: 3, c: 2 }, a: 1 }));
  });
  it('accepts null-prototype objects', () => {
    const bare: unknown = Object.setPrototypeOf({ k: 1 }, null);
    expect(text(bare)).toBe('{"k":1}');
  });
});

describe('canonical JSON rejection', () => {
  const rejected: [string, unknown][] = [
    ['undefined', undefined],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['function', () => 1],
    ['symbol', Symbol('s')],
    ['bigint', 10n],
    ['Date', new Date(0)],
    ['Map', new Map()],
    [
      'class instance',
      new (class Box {
        value = 1;
      })(),
    ],
    ['array hole', sparse()],
    ['undefined member', { a: undefined }],
    ['nested undefined', [[{ x: [undefined] }]]],
  ];
  for (const [name, value] of rejected) {
    it(`reports ${name} as an invalid JSON value`, () => {
      const result = canonicalize(value);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.diagnostics[0]?.code).toBe('INVALID_JSON_VALUE');
    });
  }
  it('reports the JSON Pointer of the offending value', () => {
    const result = canonicalize({ body: [{ id: 'a' }, { id: 'b', bad: () => 1 }] });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.diagnostics[0]?.path).toBe('/body/1/bad');
  });
  it('does not throw for getters, proxies or revoked proxies', () => {
    const getter = {
      get boom(): number {
        throw new Error('no');
      },
    };
    const revocable = Proxy.revocable({}, {});
    revocable.revoke();
    for (const value of [
      getter,
      revocable.proxy,
      new Proxy(
        {},
        {
          ownKeys: () => {
            throw new Error('no');
          },
        },
      ),
    ]) {
      const result = canonicalize(value);
      expect(result.ok).toBe(false);
    }
  });
  it('does not mutate frozen input', () => {
    const input = Object.freeze({ b: Object.freeze([1, 2]), a: Object.freeze({ y: 1, x: 2 }) });
    expect(text(input)).toBe('{"a":{"x":2,"y":1},"b":[1,2]}');
    expect(Object.keys(input)).toEqual(['b', 'a']);
  });
});

describe('canonical JSON limits', () => {
  it('reports excessive nesting without overflowing the stack', () => {
    let deep: unknown = 1;
    for (let i = 0; i < 10_000; i += 1) deep = [deep];
    const result = canonicalize(deep);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.diagnostics[0]?.code).toBe('LIMIT_EXCEEDED');
    let nested: unknown = 1;
    for (let i = 0; i < 10_000; i += 1) nested = { a: nested };
    expect(canonicalize(nested).ok).toBe(false);
  });
  it('terminates on cyclic structures through the depth limit', () => {
    const cyclic: Record<string, unknown> = {};
    cyclic['self'] = cyclic;
    const result = canonicalize(cyclic);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.diagnostics[0]?.code).toBe('LIMIT_EXCEEDED');
  });
  it('enforces each configured limit', () => {
    const tight = (overrides: Record<string, number>) => normalizeLimits(overrides).limits;
    expect(canonicalize([1, 2, 3], tight({ maxArrayLength: 2 })).ok).toBe(false);
    expect(canonicalize({ a: 1, b: 2 }, tight({ maxObjectKeys: 1 })).ok).toBe(false);
    expect(canonicalize('abcdef', tight({ maxStringLength: 5 })).ok).toBe(false);
    expect(canonicalize({ abcdef: 1 }, tight({ maxStringLength: 5 })).ok).toBe(false);
    expect(canonicalize([1, 2, 3, 4], tight({ maxJsonNodes: 3 })).ok).toBe(false);
    expect(canonicalize({ a: 'x'.repeat(50) }, tight({ maxJsonChars: 20 })).ok).toBe(false);
    expect(canonicalize([[1]], tight({ maxJsonDepth: 1 })).ok).toBe(false);
    expect(canonicalize([[1]], tight({ maxJsonDepth: 2 })).ok).toBe(true);
  });
});

describe('canonical JSON streaming', () => {
  it('delivers chunks in order to the sink', () => {
    const chunks: string[] = [];
    const diagnostics = canonicalizeTo({ b: [1, 2], a: 'x' }, (c) => chunks.push(c));
    expect(diagnostics).toEqual([]);
    expect(chunks.join('')).toBe('{"a":"x","b":[1,2]}');
    expect(chunks.length).toBeGreaterThan(5);
  });
});

describe('canonical JSON properties', () => {
  it('matches an independent reference for arbitrary JSON', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        expect(text(value)).toBe(referenceCanonical(value));
      }),
      { numRuns: 500 },
    );
  });
  it('is idempotent and round-trips through JSON.parse', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        const once = text(value);
        const parsed: unknown = JSON.parse(once);
        expect(text(parsed)).toBe(once);
      }),
      { numRuns: 300 },
    );
  });
  it('is independent of key order', () => {
    fc.assert(
      fc.property(
        fc.dictionary(fc.string({ maxLength: 6 }), fc.jsonValue(), { maxKeys: 8 }),
        (dict) => {
          const reversed = Object.fromEntries(Object.entries(dict).reverse());
          expect(text(reversed)).toBe(text(dict));
        },
      ),
      { numRuns: 300 },
    );
  });
  it('never throws for arbitrary values', () => {
    fc.assert(
      fc.property(
        fc.anything({
          withBigInt: true,
          withDate: true,
          withMap: true,
          withSet: true,
          withTypedArray: true,
          withNullPrototype: true,
          withObjectString: true,
          withSparseArray: true,
        }),
        (value) => {
          const result = canonicalize(value);
          expect(typeof result.ok).toBe('boolean');
        },
      ),
      { numRuns: 500 },
    );
  });
});
