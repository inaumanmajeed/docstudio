import { describe, expect, it } from 'vitest';
import { createFormatterRegistry } from './registry/formatters.js';
import { inferDataSchema } from './schema-assist/infer.js';
import { checkBindings } from './schema-assist/bindings.js';
import { compile } from './compile/compile.js';
import { expandComponents } from './composite/expand.js';
import { migrate } from './migration/migrate.js';
import { TITLE_TO_NAME } from './migration/migrations.fixture.js';
import { createMigrationRegistry } from './migration/registry.js';
import { validateTemplateSemantics } from './validation/semantic.js';
import { checkJsonData } from './binding/data.js';
import { createBinder } from './binding/binder.js';
import { createItemCursor } from './binding/scopes.js';
import { canonicalize } from './canonical.js';
import { resolveConfig } from './config/cascade.js';
import { createStyleResolver, type StyledNode } from './config/styles.js';
import type { ApplicationConfig } from './config/types.js';
import type { Style } from './template/types.js';
import { createEvaluator, rootScope } from './expr/evaluate.js';
import { parseExpression } from './expr/parse.js';
import type { JsonValue } from './json.js';
import { hashValue } from './hash.js';
import { normalizeLimits } from './limits.js';
import { isValidTemplate, validateTemplateStructure } from './validation/structure.js';

const relaxed = normalizeLimits({ maxTemplateNodes: 20_000 }).limits;
import { corruptFirstChild } from './json-test-helpers.fixture.js';
import { generateTemplate } from './template-generator.fixture.js';

function medianMs(run: () => void, samples = 7): number {
  run();
  const durations: number[] = [];
  for (let i = 0; i < samples; i += 1) {
    const started = performance.now();
    run();
    durations.push(performance.now() - started);
  }
  durations.sort((a, b) => a - b);
  return durations[Math.floor(durations.length / 2)] ?? Number.POSITIVE_INFINITY;
}

function bestMs(run: () => void, samples = 9): number {
  run();
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < samples; i += 1) {
    const started = performance.now();
    run();
    best = Math.min(best, performance.now() - started);
  }
  return best;
}

const budgets: readonly [string, number, number][] = [
  ['small template (259 nodes)', 3, 50],
  ['realistic template (1,555 nodes)', 4, 100],
  ['large template (9,331 nodes)', 5, 500],
  ['stress template (55,987 nodes)', 6, 3000],
];

describe('M1 performance budgets (CI runners may be several times slower than a laptop)', () => {
  for (const [label, depth, budgetMs] of budgets) {
    it(`hashes the ${label} within ${String(budgetMs)} ms`, () => {
      const { template } = generateTemplate(depth);
      const hashMs = medianMs(() => void hashValue(template));
      const canonicalMs = medianMs(() => void canonicalize(template));
      expect(hashMs).toBeLessThan(budgetMs);
      expect(canonicalMs).toBeLessThan(budgetMs);
    });
  }
  it('keeps hashing linear: 6x the nodes costs no more than 12x the time', () => {
    const small = generateTemplate(4).template;
    const large = generateTemplate(5).template;
    const smallMs = bestMs(() => void hashValue(small));
    const largeMs = bestMs(() => void hashValue(large));
    expect(largeMs / Math.max(smallMs, 0.01)).toBeLessThan(12);
  });
});

describe('M2 structural validation budgets', () => {
  const budgets: readonly [string, number, number][] = [
    ['small template (259 nodes)', 3, 100],
    ['realistic template (1,555 nodes)', 4, 250],
    ['large template (9,331 nodes)', 5, 2000],
  ];
  for (const [label, depth, budgetMs] of budgets) {
    it(`validates the ${label} within ${String(budgetMs)} ms`, () => {
      const { template } = generateTemplate(depth);
      expect(validateTemplateStructure(template, { limits: relaxed }).valid).toBe(true);
      expect(
        medianMs(() => void validateTemplateStructure(template, { limits: relaxed }), 5),
      ).toBeLessThan(budgetMs);
    });
  }
  it('keeps validation near-linear: 6x the nodes costs no more than 12x the time', () => {
    const small = generateTemplate(4).template;
    const large = generateTemplate(5).template;
    const smallMs = medianMs(() => void validateTemplateStructure(small, { limits: relaxed }), 5);
    const largeMs = medianMs(() => void validateTemplateStructure(large, { limits: relaxed }), 3);
    expect(largeMs / Math.max(smallMs, 0.01)).toBeLessThan(12);
  });
  it('reports a single error in a realistic template within 500 ms', () => {
    const broken = corruptFirstChild(generateTemplate(4).template);
    expect(validateTemplateStructure(broken).valid).toBe(false);
    expect(medianMs(() => void validateTemplateStructure(broken), 3)).toBeLessThan(500);
  });
});

describe('M3 expression budgets', () => {
  const rows: JsonValue[] = [];
  for (let i = 0; i < 100_000; i += 1) {
    rows.push({
      quantity: (i % 9) + 1,
      price: `${String((i * 37) % 500)}.${String(10 + (i % 90))}`,
    });
  }
  const lineTotal = {
    fn: 'round',
    args: [
      { fn: 'mul', args: [{ path: 'quantity' }, { fn: 'number', args: [{ path: 'price' }] }] },
      2,
    ],
  };

  it('evaluates a per-row expression over 100,000 rows within 1,000 ms', () => {
    const expression = parseExpression(lineTotal).expression;
    if (expression === undefined) throw new Error('parse failed');
    const evaluator = createEvaluator();
    const root: JsonValue = { rows };
    expect(
      medianMs(() => {
        for (const row of rows) evaluator.evaluate(expression, { root, current: row });
      }, 3),
    ).toBeLessThan(1000);
  });
  it('evaluates a footer aggregate over 100,000 rows within 1,000 ms', () => {
    const expression = parseExpression({
      fn: 'sum',
      args: [{ path: '$rows' }],
      of: lineTotal,
    }).expression;
    if (expression === undefined) throw new Error('parse failed');
    const evaluator = createEvaluator();
    const root: JsonValue = { rows };
    const result = evaluator.evaluate(expression, { root, current: root, rows });
    expect(result.diagnostics).toEqual([]);
    expect(typeof result.value).toBe('number');
    expect(
      medianMs(() => void evaluator.evaluate(expression, { root, current: root, rows }), 3),
    ).toBeLessThan(1000);
  });
  it('parses 10,000 invoice-sized expressions within 1,000 ms', () => {
    expect(
      medianMs(() => {
        for (let i = 0; i < 10_000; i += 1)
          parseExpression({ fn: 'sum', args: [{ path: '$rows' }], of: lineTotal });
      }, 3),
    ).toBeLessThan(1000);
  });
  it('keeps aggregate evaluation linear: 10x the rows costs no more than 20x the time', () => {
    const expression = parseExpression({
      fn: 'sum',
      args: [{ path: '$rows' }],
      of: lineTotal,
    }).expression;
    if (expression === undefined) throw new Error('parse failed');
    const evaluator = createEvaluator();
    const small = rows.slice(0, 10_000);
    const run = (list: JsonValue[]) =>
      medianMs(
        () => void evaluator.evaluate(expression, { root: null, current: null, rows: list }),
        5,
      );
    expect(run(rows) / Math.max(run(small), 0.01)).toBeLessThan(20);
  });
});

describe('M4 configuration budgets', () => {
  const tokens: Record<string, string | number> = {};
  for (let i = 0; i < 1000; i += 1) tokens[`t${String(i)}`] = i % 2 === 0 ? '#aabbcc' : i;
  const styles: Record<string, Style> = {};
  for (let i = 0; i < 500; i += 1) {
    styles[`s${String(i)}`] = { fontSize: 8 + (i % 8), color: { token: 't0' }, padding: [1, 2] };
  }
  const application: ApplicationConfig = {
    tokens,
    styles,
    style: { fontSize: 10 },
    locks: ['page.size', 'tokens.t1'],
  };

  it('resolves 1,000 tokens and 500 styles within 200 ms', () => {
    expect(
      medianMs(
        () => void resolveConfig({ application, template: { config: { tokens: { extra: 'x' } } } }),
        5,
      ),
    ).toBeLessThan(200);
  });
  it('resolves 20,000 nodes that share a named style within 200 ms', () => {
    const { scope } = resolveConfig({ application });
    const nodes: StyledNode[] = Array.from({ length: 20_000 }, () => ({ styleRef: 's3' }));
    expect(
      medianMs(() => {
        const resolver = createStyleResolver(scope);
        for (const node of nodes) resolver.resolve(node, '/n', () => false);
      }, 5),
    ).toBeLessThan(200);
  });
  it('resolves 20,000 nodes with their own style within 500 ms', () => {
    const { scope } = resolveConfig({ application });
    const nodes: StyledNode[] = Array.from({ length: 20_000 }, (_, i) => ({
      style: {
        fontSize: 9 + (i % 5),
        color: { token: 't0' },
        border: { width: 1, color: '#000000' },
      },
    }));
    expect(
      medianMs(() => {
        const resolver = createStyleResolver(scope);
        for (const node of nodes) resolver.resolve(node, '/n', () => false);
      }, 5),
    ).toBeLessThan(500);
  });
  it('resolves 20,000 nodes with a named style and two conditions within 800 ms', () => {
    const { scope } = resolveConfig({ application });
    const nodes: StyledNode[] = Array.from({ length: 20_000 }, (_, i) => ({
      styleRef: 's2',
      style: { fontSize: 12 },
      styleWhen: [
        { when: i % 2 === 0, style: { color: '#ff0000' } },
        { when: i % 3 === 0, style: { fontWeight: 'bold' } },
      ],
    }));
    expect(
      medianMs(() => {
        const resolver = createStyleResolver(scope);
        for (const node of nodes) resolver.resolve(node, '/n', (condition) => condition === true);
      }, 5),
    ).toBeLessThan(800);
  });
});

describe('M5 binding budgets', () => {
  const rows: JsonValue[] = [];
  for (let i = 0; i < 100_000; i += 1) {
    rows.push({
      id: `r${String(i)}`,
      name: `Item ${String(i)}`,
      quantity: (i % 9) + 1,
      tags: ['a', 'b'],
    });
  }
  const root: JsonValue = { rows };
  const compile = (input: unknown) => {
    const parsed = parseExpression(input);
    if (parsed.expression === undefined) throw new Error('parse failed');
    return parsed.expression;
  };
  const top = { root, current: root };

  it('binds 100,000 text values within 300 ms', () => {
    const expression = compile({ path: 'name' });
    const binder = createBinder();
    expect(
      medianMs(() => {
        const cursor = createItemCursor(top, rows);
        for (let i = 0; i < rows.length; i += 1) binder.bindText(expression, cursor.at(i));
      }, 3),
    ).toBeLessThan(300);
  });
  it('binds 100,000 missing values under the warn policy within 500 ms', () => {
    const expression = compile({ path: 'absent' });
    const binder = createBinder({ policy: 'warn' });
    expect(
      medianMs(() => {
        const cursor = createItemCursor(top, rows);
        for (let i = 0; i < rows.length; i += 1) binder.bindText(expression, cursor.at(i));
      }, 3),
    ).toBeLessThan(500);
  });
  it('binds 100,000 four-segment texts within 800 ms', () => {
    const segments = ['Item: ', { path: 'name' }, ' x', { path: 'quantity' }].map(compile);
    const binder = createBinder();
    expect(
      medianMs(() => {
        const cursor = createItemCursor(top, rows);
        for (let i = 0; i < rows.length; i += 1) binder.bindSegments(segments, cursor.at(i));
      }, 3),
    ).toBeLessThan(800);
  });
  it('binds 100,000 collection sources within 300 ms', () => {
    const expression = compile({ path: 'tags' });
    const binder = createBinder();
    expect(
      medianMs(() => {
        const cursor = createItemCursor(top, rows);
        for (let i = 0; i < rows.length; i += 1) binder.bindCollection(expression, cursor.at(i));
      }, 3),
    ).toBeLessThan(300);
  });
  it('bounds-checks a 600,000-node dataset within 1,000 ms', () => {
    expect(checkJsonData(root)).toEqual([]);
    expect(medianMs(() => void checkJsonData(root), 3)).toBeLessThan(1000);
  });
});

describe('M6 formatter budgets', () => {
  const registry = createFormatterRegistry({ locale: 'en' });
  const evaluator = createEvaluator({ formatters: registry });
  const scope = rootScope({ amount: 1234.5, when: '2024-03-05' });
  const compile = (input: unknown) => {
    const parsed = parseExpression(input);
    if (parsed.expression === undefined) throw new Error('parse failed');
    return parsed.expression;
  };
  it('formats 100,000 currency values within 600 ms', () => {
    const expression = compile({ fn: 'format', args: ['currency', { path: 'amount' }, 'USD'] });
    expect(
      medianMs(() => {
        for (let i = 0; i < 100_000; i += 1) evaluator.evaluate(expression, scope);
      }, 3),
    ).toBeLessThan(600);
  });
  it('formats 100,000 dates within 900 ms', () => {
    const expression = compile({ fn: 'format', args: ['date', { path: 'when' }] });
    expect(
      medianMs(() => {
        for (let i = 0; i < 100_000; i += 1) evaluator.evaluate(expression, scope);
      }, 3),
    ).toBeLessThan(900);
  });
});

describe('M7 semantic validation budgets', () => {
  const limits = normalizeLimits({ maxTemplateNodes: 20_000 }).limits;
  it('checks a 1,555-node template within 100 ms and a 9,331-node template within 300 ms', () => {
    for (const [depth, budgetMs] of [
      [4, 100],
      [5, 300],
    ] as const) {
      const { template } = generateTemplate(depth);
      if (!isValidTemplate(template, { limits })) throw new Error('generated template is invalid');
      expect(medianMs(() => void validateTemplateSemantics(template, { limits }), 3)).toBeLessThan(
        budgetMs,
      );
    }
  });
});

describe('M8 migration budgets', () => {
  const limits = normalizeLimits({ maxTemplateNodes: 20_000 }).limits;
  const registry = createMigrationRegistry([TITLE_TO_NAME]);
  it('migrates a 1,555-node template within 250 ms and a 9,331-node template within 600 ms', () => {
    for (const [depth, budgetMs] of [
      [4, 250],
      [5, 600],
    ] as const) {
      const legacy = { ...generateTemplate(depth).template, schemaVersion: '0.9.0', title: 'T' };
      expect(medianMs(() => void migrate(legacy, { registry, limits }), 3)).toBeLessThan(budgetMs);
    }
  });
});

describe('M9 composite budgets', () => {
  const limits = normalizeLimits({ maxTemplateNodes: 50_000 }).limits;
  const component = {
    schemaVersion: '1.0.0',
    body: [
      {
        id: 'box',
        type: 'stack',
        children: [
          { id: 'title', type: 'text', content: [{ path: '$props.title' }] },
          { id: 'main', type: 'slot', slot: 'main' },
        ],
      },
    ],
  };
  const body = Array.from({ length: 2000 }, (_, i) => ({
    id: `n${String(i)}`,
    type: 'component',
    ref: 'card@1.0.0',
    props: { title: 'T' },
    slots: { main: [{ id: `s${String(i)}`, type: 'text', content: ['x'] }] },
  }));
  const host = { schemaVersion: '1.0.0', imports: [{ alias: 'card', ref: 'card@1.0.0' }], body };
  it('expands 2,000 instances of one component within 400 ms', () => {
    if (!isValidTemplate(host, { limits })) throw new Error('invalid host');
    const store = { get: () => ({ template: component }) };
    expect(medianMs(() => void expandComponents(host, { store, limits }), 3)).toBeLessThan(400);
  });
});

describe('M10 compile budgets', () => {
  const limits = normalizeLimits({ maxTemplateNodes: 20_000 }).limits;
  const lineTotal = { fn: 'mul', args: [{ path: 'quantity' }, { path: 'price' }] };
  const report = {
    schemaVersion: '1.0.0',
    body: [
      { id: 'head', type: 'text', content: ['Report: ', { path: 'title' }] },
      {
        id: 'items',
        type: 'table',
        source: { path: 'rows' },
        columns: [
          { id: 'id', header: 'Id', cell: { path: 'id' } },
          { id: 'qty', header: 'Qty', cell: { path: 'quantity' } },
          { id: 'total', header: 'Total', cell: { fn: 'format', args: ['number', lineTotal, 2] } },
        ],
        footer: [
          {
            cells: [
              { text: 'Total', span: 2 },
              { expr: { fn: 'sum', args: [{ path: '$rows' }], of: lineTotal } },
            ],
          },
        ],
      },
    ],
  };
  const dataOf = (count: number) => ({
    title: 'Q',
    rows: Array.from({ length: count }, (_, i) => ({
      id: `R${String(i)}`,
      quantity: (i % 9) + 1,
      price: i + 0.25,
    })),
  });
  it('compiles a 500 row report within 150 ms', () => {
    const data = dataOf(500);
    expect(medianMs(() => void compile({ template: report, data, limits }), 3)).toBeLessThan(150);
  });
  it('compiles a 5,000 row table within 1,500 ms', () => {
    const data = dataOf(5000);
    expect(compile({ template: report, data, limits }).ok).toBe(true);
    expect(medianMs(() => void compile({ template: report, data, limits }), 3)).toBeLessThan(1500);
  });
});

describe('M13 schema-assist budgets', () => {
  const limits = normalizeLimits({ maxTemplateNodes: 20_000 }).limits;
  const rows = Array.from({ length: 100_000 }, (_, i) => ({
    id: `R${String(i)}`,
    quantity: i % 9,
    tags: ['a'],
  }));
  it('infers a schema from 100,000 rows with default sampling within 200 ms and a full scan within 3 s', () => {
    expect(medianMs(() => void inferDataSchema({ rows }), 3)).toBeLessThan(200);
    expect(
      medianMs(() => void inferDataSchema({ rows }, { sampleLimit: 100_000 }), 3),
    ).toBeLessThan(3000);
  });
  it('checks the bindings of a 1,555-node template within 150 ms', () => {
    const { template } = generateTemplate(4);
    if (!isValidTemplate(template, { limits })) throw new Error('invalid generated template');
    const schema = inferDataSchema({ rows });
    expect(medianMs(() => void checkBindings(template, schema, { limits }), 3)).toBeLessThan(150);
  });
});
