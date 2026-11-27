import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  createEvaluator,
  createFormatterRegistry,
  parseExpression,
  rootScope,
} from '../../src/core/index.js';
import { formatTable, measure } from './harness.js';

const COUNT = 100_000;
const registry = createFormatterRegistry({ locale: 'en' });
const evaluator = createEvaluator({ formatters: registry });
const table: string[][] = [['case', 'count', 'median ms', 'ns per call']];
const results: Record<string, unknown>[] = [];
let sink = 0;

function run(name: string, body: (i: number) => number): void {
  const medianMs = measure(
    name,
    () => {
      for (let i = 0; i < COUNT; i += 1) sink += body(i);
    },
    { minSamples: 5, timeBudgetMs: 1500 },
  ).medianMs;
  table.push([name, String(COUNT), medianMs.toFixed(2), ((medianMs * 1e6) / COUNT).toFixed(0)]);
  results.push({ name, count: COUNT, medianMs });
}

const compile = (input: unknown) => {
  const parsed = parseExpression(input);
  if (parsed.expression === undefined) throw new Error('parse failed');
  return parsed.expression;
};
const scope = rootScope({ amount: 1234.5, when: '2024-03-05', ratio: 0.256, flag: true });
const forms: [string, unknown][] = [
  ['currency', ['currency', { path: 'amount' }, 'USD']],
  ['number', ['number', { path: 'amount' }, 2]],
  ['percent', ['percent', { path: 'ratio' }, 1]],
  ['date', ['date', { path: 'when' }, 'medium']],
  ['boolean', ['boolean', { path: 'flag' }]],
];
for (const [name, args] of forms) {
  const expression = compile({ fn: 'format', args });
  run(`format ${name} through the evaluator`, () => {
    const value = evaluator.evaluate(expression, scope).value;
    return typeof value === 'string' ? value.length : 0;
  });
}

if (sink < 0) throw new Error('unreachable');
console.log(formatTable(table));
const directory = join(import.meta.dirname, '..', '..', 'validation', 'artifacts', 'benchmarks');
mkdirSync(directory, { recursive: true });
writeFileSync(
  join(directory, 'core-m6-formatters.json'),
  `${JSON.stringify({ node: process.version, platform: `${process.platform} ${process.arch}`, results }, null, 2)}\n`,
);
