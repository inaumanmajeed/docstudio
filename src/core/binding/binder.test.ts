import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Expression } from '../expr/compiled.js';
import { rootScope, type Formatter } from '../expr/evaluate.js';
import { parseExpression } from '../expr/parse.js';
import { isJsonValue } from '../json-test-helpers.fixture.js';
import type { JsonValue } from '../json.js';
import { normalizeLimits } from '../limits.js';
import { createBinder, DEFAULT_PLACEHOLDER } from './binder.js';
import type { MissingPolicy } from './types.js';

function compile(input: unknown, basePath = '/body/0/content/0'): Expression {
  const parsed = parseExpression(input, { basePath });
  if (parsed.expression === undefined) throw new Error(JSON.stringify(parsed.diagnostics));
  return parsed.expression;
}

const DATA: JsonValue = {
  str: 'x',
  num: 5,
  zero: 0,
  bool: false,
  nul: null,
  empty: '',
  emptyList: [],
  list: [1, 2],
  obj: { a: 1 },
  customer: { name: 'Ada', phone: null },
};

const POLICIES: readonly MissingPolicy[] = ['blank', 'placeholder', 'warn', 'error'];
const path = (p: string, fallback?: unknown): unknown =>
  fallback === undefined ? { path: p } : { path: p, fallback };

describe('text bindings: classification and policies', () => {
  const expectation: Record<
    MissingPolicy,
    { text: string; code: string | undefined; severity: string | undefined; failed: boolean }
  > = {
    blank: { text: '', code: undefined, severity: undefined, failed: false },
    placeholder: { text: DEFAULT_PLACEHOLDER, code: undefined, severity: undefined, failed: false },
    warn: { text: '', code: 'MISSING_DATA', severity: 'warning', failed: false },
    error: { text: '', code: 'MISSING_DATA', severity: 'error', failed: true },
  };
  for (const [name, source, state] of [
    ['absent key', 'nothing', 'missing'],
    ['null', 'nul', 'null'],
  ] as const) {
    for (const policy of POLICIES) {
      it(`${name} under ${policy}`, () => {
        const binder = createBinder({ policy });
        const result = binder.bindText(compile(path(source)), rootScope(DATA));
        const want = expectation[policy];
        expect(result).toEqual({ text: want.text, state, failed: want.failed });
        const diagnostics = binder.report().diagnostics;
        if (want.code === undefined) expect(diagnostics).toEqual([]);
        else
          expect(diagnostics).toEqual([
            {
              code: want.code,
              severity: want.severity,
              message: `no value for "${source}"`,
              path: '/body/0/content/0',
            },
          ]);
      });
    }
  }
  for (const policy of POLICIES) {
    it(`an empty string is shown as empty under ${policy}, without a diagnostic`, () => {
      const binder = createBinder({ policy });
      expect(binder.bindText(compile(path('empty')), rootScope(DATA))).toEqual({
        text: '',
        state: 'empty',
        failed: false,
      });
      expect(binder.report().diagnostics).toEqual([]);
    });
    for (const [name, source] of [
      ['an empty array', 'emptyList'],
      ['a non-empty array', 'list'],
      ['an object', 'obj'],
    ] as const) {
      it(`${name} is the wrong type for text under ${policy}`, () => {
        const binder = createBinder({ policy });
        const result = binder.bindText(compile(path(source)), rootScope(DATA));
        expect(result.state).toBe('wrongType');
        expect(result.text).toBe(policy === 'placeholder' ? DEFAULT_PLACEHOLDER : '');
        expect(result.failed).toBe(policy === 'error');
        expect(binder.report().diagnostics).toEqual([
          {
            code: 'WRONG_TYPE',
            severity: policy === 'error' ? 'error' : 'warning',
            message: `"${source}" does not hold text`,
            path: '/body/0/content/0',
          },
        ]);
      });
    }
  }
  it('displays strings, numbers (including zero) and booleans', () => {
    const binder = createBinder({ policy: 'error' });
    expect(binder.bindText(compile(path('str')), rootScope(DATA)).text).toBe('x');
    expect(binder.bindText(compile(path('num')), rootScope(DATA)).text).toBe('5');
    expect(binder.bindText(compile(path('zero')), rootScope(DATA)).text).toBe('0');
    expect(binder.bindText(compile(path('bool')), rootScope(DATA)).text).toBe('false');
    expect(binder.bindText(compile('literal'), rootScope(DATA)).text).toBe('literal');
    expect(binder.report().diagnostics).toEqual([]);
  });
  it('lets a call override the policy and a binder use a custom placeholder', () => {
    const binder = createBinder({ policy: 'blank', placeholder: 'n/a' });
    expect(binder.bindText(compile(path('nothing')), rootScope(DATA)).text).toBe('');
    expect(binder.bindText(compile(path('nothing')), rootScope(DATA), 'placeholder').text).toBe(
      'n/a',
    );
    expect(binder.bindText(compile(path('nothing')), rootScope(DATA), 'error').failed).toBe(true);
  });
  it('defaults to the placeholder policy', () => {
    expect(createBinder().bindText(compile(path('nothing')), rootScope(DATA)).text).toBe(
      DEFAULT_PLACEHOLDER,
    );
  });
});

describe('fallbacks', () => {
  it('replace only undefined', () => {
    const binder = createBinder({ policy: 'warn' });
    const text = (source: string): string =>
      binder.bindText(compile(path(source, 'n/a')), rootScope(DATA)).text;
    expect(text('nothing')).toBe('n/a');
    expect(text('customer.phone')).toBe('');
    expect(text('empty')).toBe('');
    expect(text('zero')).toBe('0');
    expect(text('bool')).toBe('false');
    expect(text('str')).toBe('x');
  });
  it('chain through paths and then apply the policy', () => {
    const chained = compile(path('nothing', path('also.nothing', path('customer.name'))));
    expect(createBinder().bindText(chained, rootScope(DATA)).text).toBe('Ada');
    const unresolved = compile(path('nothing', path('also.nothing')));
    const binder = createBinder({ policy: 'warn' });
    expect(binder.bindText(unresolved, rootScope(DATA)).state).toBe('missing');
    expect(binder.report().diagnostics[0]?.code).toBe('MISSING_DATA');
  });
  it('are recorded in the trace', () => {
    const binder = createBinder({ trace: true });
    binder.bindText(compile(path('nothing', 'n/a')), rootScope(DATA));
    binder.bindText(compile(path('str', 'n/a')), rootScope(DATA));
    expect(binder.report().trace.map((t) => [t.label, t.usedFallback, t.outcome])).toEqual([
      ['nothing', true, 'value'],
      ['str', false, 'value'],
    ]);
  });
});

describe('text segments', () => {
  it('concatenates literals and bindings', () => {
    const segments = [
      'Hello ',
      path('customer.name'),
      '! You have ',
      path('num'),
      ' items, paid: ',
      path('bool'),
    ].map((s, i) => compile(s, `/content/${String(i)}`));
    const result = createBinder().bindSegments(segments, rootScope(DATA));
    expect(result).toEqual({
      text: 'Hello Ada! You have 5 items, paid: false',
      state: 'present',
      failed: false,
    });
  });
  it('applies the policy per segment and reports the first non-present state', () => {
    const segments = ['A', path('nothing'), 'B', path('empty')].map((s, i) =>
      compile(s, `/content/${String(i)}`),
    );
    const blank = createBinder({ policy: 'blank' }).bindSegments(segments, rootScope(DATA));
    expect(blank).toEqual({ text: 'AB', state: 'missing', failed: false });
    const placeholder = createBinder({ policy: 'placeholder' }).bindSegments(
      segments,
      rootScope(DATA),
    );
    expect(placeholder.text).toBe(`A${DEFAULT_PLACEHOLDER}B`);
  });
  it('marks the whole result failed when any segment fails under the error policy', () => {
    const binder = createBinder({ policy: 'error' });
    const result = binder.bindSegments(
      [compile('x', '/c/0'), compile(path('nothing'), '/c/1'), compile(path('obj'), '/c/2')],
      rootScope(DATA),
    );
    expect(result.failed).toBe(true);
    expect(result.text).toBe('x');
    expect(binder.report().diagnostics.map((d) => [d.code, d.path])).toEqual([
      ['MISSING_DATA', '/c/1'],
      ['WRONG_TYPE', '/c/2'],
    ]);
  });
  it('treats an empty segment list as empty text', () => {
    expect(createBinder().bindSegments([], rootScope(DATA))).toEqual({
      text: '',
      state: 'empty',
      failed: false,
    });
  });
  it('shows computed values through formatters', () => {
    const formatters = new Map<string, Formatter>([
      ['upper', (v) => (typeof v === 'string' ? v.toUpperCase() : undefined)],
    ]);
    const binder = createBinder({ formatters });
    expect(
      binder.bindText(
        compile({ fn: 'format', args: ['upper', path('customer.name')] }),
        rootScope(DATA),
      ).text,
    ).toBe('ADA');
  });
});

describe('collection bindings', () => {
  const policies = ['blank', 'placeholder'] as const;
  it('returns present and empty arrays without diagnostics', () => {
    const binder = createBinder({ policy: 'error' });
    const list = binder.bindCollection(compile(path('list')), rootScope(DATA));
    expect(list).toEqual({ items: [1, 2], state: 'present', failed: false });
    const empty = binder.bindCollection(compile(path('emptyList')), rootScope(DATA));
    expect(empty).toEqual({ items: [], state: 'empty', failed: false });
    expect(binder.report().diagnostics).toEqual([]);
  });
  it('returns the source array itself without copying it', () => {
    const rows: JsonValue[] = [{ a: 1 }];
    const result = createBinder().bindCollection(compile(path('rows')), rootScope({ rows }));
    expect(result.items).toBe(rows);
  });
  for (const policy of policies) {
    it(`treats missing and null as an empty list without a diagnostic under ${policy}`, () => {
      const binder = createBinder({ policy });
      expect(binder.bindCollection(compile(path('nothing')), rootScope(DATA))).toEqual({
        items: [],
        state: 'missing',
        failed: false,
      });
      expect(binder.bindCollection(compile(path('nul')), rootScope(DATA))).toEqual({
        items: [],
        state: 'null',
        failed: false,
      });
      expect(binder.report().diagnostics).toEqual([]);
    });
  }
  it('warns or fails for a missing source under warn and error', () => {
    const warn = createBinder({ policy: 'warn' });
    expect(warn.bindCollection(compile(path('nothing')), rootScope(DATA)).failed).toBe(false);
    expect(warn.report().diagnostics[0]).toMatchObject({
      code: 'MISSING_DATA',
      severity: 'warning',
    });
    const error = createBinder({ policy: 'error' });
    expect(error.bindCollection(compile(path('nul')), rootScope(DATA))).toEqual({
      items: [],
      state: 'null',
      failed: true,
    });
    expect(error.report().diagnostics[0]).toMatchObject({
      code: 'MISSING_DATA',
      severity: 'error',
    });
  });
  it('reports a non-array source as the wrong type', () => {
    for (const source of ['str', 'num', 'obj', 'empty']) {
      const binder = createBinder({ policy: 'warn' });
      const result = binder.bindCollection(compile(path(source)), rootScope(DATA));
      expect(result).toEqual({ items: [], state: 'wrongType', failed: false });
      expect(binder.report().diagnostics[0]?.code).toBe('WRONG_TYPE');
    }
    const strict = createBinder({ policy: 'error' });
    expect(strict.bindCollection(compile(path('obj')), rootScope(DATA)).failed).toBe(true);
  });
  it('enforces the repeater row limit', () => {
    const limits = normalizeLimits({ maxRepeaterRows: 3 }).limits;
    const binder = createBinder({ limits });
    const result = binder.bindCollection(compile(path('rows')), rootScope({ rows: [1, 2, 3, 4] }));
    expect(result).toEqual({ items: [], state: 'present', failed: true });
    expect(binder.report().diagnostics[0]?.code).toBe('LIMIT_EXCEEDED');
    expect(
      binder.bindCollection(compile(path('rows')), rootScope({ rows: [1, 2, 3] })).items,
    ).toHaveLength(3);
  });
});

describe('conditions', () => {
  it('uses the expression truthiness rules and never applies a missing-data policy', () => {
    const binder = createBinder({ policy: 'error' });
    const check = (source: unknown): boolean => binder.condition(compile(source), rootScope(DATA));
    expect(check(path('str'))).toBe(true);
    expect(check(path('zero'))).toBe(false);
    expect(check(path('empty'))).toBe(false);
    expect(check(path('emptyList'))).toBe(false);
    expect(check(path('list'))).toBe(true);
    expect(check(path('nothing'))).toBe(false);
    expect(check({ fn: 'gt', args: [path('num'), 3] })).toBe(true);
    expect(binder.report().diagnostics).toEqual([]);
  });
  it('collects evaluation diagnostics', () => {
    const binder = createBinder();
    expect(binder.condition(compile({ fn: 'gt', args: [1, 'a'] }), rootScope(DATA))).toBe(false);
    expect(binder.report().diagnostics[0]?.code).toBe('TYPE_ERROR');
  });
});

describe('evaluation failures', () => {
  it('marks a binding failed when evaluation hits a limit', () => {
    const limits = normalizeLimits({ maxEvaluationSteps: 20 }).limits;
    const binder = createBinder({ limits });
    const heavy = compile({
      fn: 'sum',
      args: [path('values')],
      of: { fn: 'add', args: [path('$index'), 1] },
    });
    const result = binder.bindText(heavy, rootScope({ values: new Array<number>(500).fill(1) }));
    expect(result.failed).toBe(true);
    expect(result.state).toBe('missing');
    expect(
      binder
        .report()
        .diagnostics.some((d) => d.code === 'LIMIT_EXCEEDED' && d.severity === 'error'),
    ).toBe(true);
  });
  it('caps the diagnostics it keeps', () => {
    const limits = normalizeLimits({ maxDiagnostics: 5 }).limits;
    const binder = createBinder({ limits, policy: 'warn' });
    const expression = compile(path('nothing'));
    for (let i = 0; i < 100; i += 1) binder.bindText(expression, rootScope(DATA));
    const diagnostics = binder.report().diagnostics;
    expect(diagnostics.length).toBeLessThanOrEqual(6);
    expect(diagnostics.at(-1)?.code).toBe('DIAGNOSTICS_TRUNCATED');
  });
});

describe('trace', () => {
  it('records pointer, label, kind, types, state and outcome for every binding', () => {
    const binder = createBinder({ trace: true, policy: 'warn' });
    binder.bindText(compile(path('str'), '/a'), rootScope(DATA));
    binder.bindText(compile(path('nothing'), '/b'), rootScope(DATA));
    binder.bindText(compile(path('obj'), '/c'), rootScope(DATA));
    binder.bindText(compile(path('empty'), '/d'), rootScope(DATA));
    binder.bindText(compile({ fn: 'add', args: [1, 2] }, '/e'), rootScope(DATA));
    binder.bindText(compile('lit', '/f'), rootScope(DATA));
    binder.bindCollection(compile(path('list'), '/g'), rootScope(DATA));
    expect(binder.report().trace).toEqual([
      {
        pointer: '/a',
        label: 'str',
        kind: 'path',
        valueType: 'string',
        state: 'present',
        usedFallback: false,
        outcome: 'value',
        preview: '"x"',
      },
      {
        pointer: '/b',
        label: 'nothing',
        kind: 'path',
        valueType: 'undefined',
        state: 'missing',
        usedFallback: false,
        outcome: 'warned',
        preview: 'undefined',
      },
      {
        pointer: '/c',
        label: 'obj',
        kind: 'path',
        valueType: 'object',
        state: 'wrongType',
        usedFallback: false,
        outcome: 'warned',
        preview: '{"a":1}',
      },
      {
        pointer: '/d',
        label: 'empty',
        kind: 'path',
        valueType: 'string',
        state: 'empty',
        usedFallback: false,
        outcome: 'empty',
        preview: '""',
      },
      {
        pointer: '/e',
        label: 'add',
        kind: 'call',
        valueType: 'number',
        state: 'present',
        usedFallback: false,
        outcome: 'value',
        preview: '3',
      },
      {
        pointer: '/f',
        label: 'value',
        kind: 'literal',
        valueType: 'string',
        state: 'present',
        usedFallback: false,
        outcome: 'value',
        preview: '"lit"',
      },
      {
        pointer: '/g',
        label: 'list',
        kind: 'path',
        valueType: 'array',
        state: 'present',
        usedFallback: false,
        outcome: 'value',
        preview: '[1,2]',
      },
    ]);
  });
  it('truncates long previews and caps the number of entries', () => {
    const limits = normalizeLimits({ maxTraceEntries: 3 }).limits;
    const binder = createBinder({ trace: true, limits });
    const long = compile(path('bulky'), '/x');
    for (let i = 0; i < 10; i += 1) binder.bindText(long, rootScope({ bulky: 'y'.repeat(500) }));
    const report = binder.report();
    expect(report.trace).toHaveLength(3);
    expect(report.traceTruncated).toBe(true);
    expect(report.trace[0]?.preview.length).toBeLessThanOrEqual(84);
  });
  it('records nothing when off and does not change the result when on', () => {
    const expression = compile(path('nothing', 'n/a'));
    const quiet = createBinder();
    const traced = createBinder({ trace: true });
    expect(quiet.bindText(expression, rootScope(DATA))).toEqual(
      traced.bindText(expression, rootScope(DATA)),
    );
    expect(quiet.report().trace).toEqual([]);
    expect(quiet.report().traceTruncated).toBe(false);
    expect(traced.report().trace).toHaveLength(1);
  });
});

describe('robustness', () => {
  const jsonData: fc.Arbitrary<JsonValue> = fc.jsonValue().map((value) => {
    const candidate: unknown = value;
    return isJsonValue(candidate) ? candidate : null;
  });
  it('never throws and keeps failed and diagnostics consistent for arbitrary data and policies', () => {
    const sources = ['a', 'a.b', 'items[0]', '$index', '$rows', '$count', 'x.y.z'];
    fc.assert(
      fc.property(
        fc.constantFrom(...sources),
        fc.constantFrom(...POLICIES),
        jsonData,
        fc.boolean(),
        (source, policy, data, withFallback) => {
          const expression = compile(withFallback ? path(source, 'fb') : path(source));
          const binder = createBinder({ policy, trace: true });
          const text = binder.bindText(expression, rootScope(data));
          const collection = binder.bindCollection(expression, rootScope(data));
          const report = binder.report();
          expect(typeof text.text).toBe('string');
          expect(Array.isArray(collection.items)).toBe(true);
          for (const result of [text, collection]) {
            if (result.failed)
              expect(report.diagnostics.some((d) => d.severity === 'error')).toBe(true);
          }
          if (policy === 'blank' || policy === 'placeholder') {
            expect(report.diagnostics.some((d) => d.code === 'MISSING_DATA')).toBe(false);
          }
          if (policy !== 'error') expect(text.failed).toBe(false);
        },
      ),
      { numRuns: 600 },
    );
  });
});
