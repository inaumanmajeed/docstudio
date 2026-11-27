import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  checkJsonData,
  createBinder,
  createItemCursor,
  parseExpression,
  rootScope,
  type Expression,
  type JsonValue,
} from '../../src/core/index.js';
import { formatTable, measure } from './harness.js';

const ROWS = 100_000;

function compile(input: unknown): Expression {
  const parsed = parseExpression(input);
  if (parsed.expression === undefined) throw new Error('parse failed');
  return parsed.expression;
}

const rows: JsonValue[] = [];
for (let i = 0; i < ROWS; i += 1) {
  rows.push({
    id: `r${String(i)}`,
    name: `Item ${String(i)}`,
    quantity: (i % 9) + 1,
    note: i % 4 === 0 ? null : 'ok',
    tags: ['a', 'b'],
  });
}
const root: JsonValue = { rows };
const top = rootScope(root);

const table: string[][] = [['case', 'count', 'median ms', 'ns per item']];
const results: Record<string, unknown>[] = [];
let sink = 0;

function record(name: string, count: number, medianMs: number): void {
  table.push([name, String(count), medianMs.toFixed(2), ((medianMs * 1e6) / count).toFixed(0)]);
  results.push({ name, count, medianMs });
}

function bindEach(
  name: string,
  run: (cursor: ReturnType<typeof createItemCursor>, index: number) => number,
): void {
  record(
    name,
    ROWS,
    measure(
      name,
      () => {
        const cursor = createItemCursor(top, rows);
        for (let i = 0; i < ROWS; i += 1) sink += run(cursor, i);
      },
      { minSamples: 5, timeBudgetMs: 1500 },
    ).medianMs,
  );
}

const present = compile({ path: 'name' });
const missing = compile({ path: 'absent' });
const nullable = compile({ path: 'note' });
const computed = compile({ fn: 'mul', args: [{ path: 'quantity' }, 3] });
const segments = ['Item: ', { path: 'name' }, ' x', { path: 'quantity' }].map(compile);
const source = compile({ path: 'tags' });

const plain = createBinder({ policy: 'placeholder' });
bindEach('text, present value', (c, i) => plain.bindText(present, c.at(i)).text.length);
bindEach(
  'text, missing value, placeholder policy',
  (c, i) => plain.bindText(missing, c.at(i)).text.length,
);
bindEach(
  'text, null value, placeholder policy',
  (c, i) => plain.bindText(nullable, c.at(i)).text.length,
);
bindEach('text, computed value', (c, i) => plain.bindText(computed, c.at(i)).text.length);
bindEach('text, four segments', (c, i) => plain.bindSegments(segments, c.at(i)).text.length);
bindEach('collection, present array', (c, i) => plain.bindCollection(source, c.at(i)).items.length);

const warning = createBinder({ policy: 'warn' });
bindEach(
  'text, missing value, warn policy (diagnostics capped)',
  (c, i) => warning.bindText(missing, c.at(i)).text.length,
);

const traced = createBinder({ policy: 'placeholder', trace: true });
bindEach(
  'text, present value, trace on (entries capped)',
  (c, i) => traced.bindText(present, c.at(i)).text.length,
);

record(
  'checkJsonData over the 100,000-row dataset',
  ROWS,
  measure(
    'check',
    () => {
      sink += checkJsonData(root).length;
    },
    { minSamples: 5, timeBudgetMs: 1500 },
  ).medianMs,
);

if (sink < 0) throw new Error('unreachable');
console.log(formatTable(table));
const directory = join(import.meta.dirname, '..', '..', 'validation', 'artifacts', 'benchmarks');
mkdirSync(directory, { recursive: true });
writeFileSync(
  join(directory, 'core-m5-binding.json'),
  `${JSON.stringify({ node: process.version, platform: `${process.platform} ${process.arch}`, results }, null, 2)}\n`,
);
