import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  checkBindings,
  inferDataSchema,
  isValidTemplate,
  listBindingPaths,
  normalizeLimits,
  type JsonValue,
} from '../../src/core/index.js';
import { generateTemplate } from '../../src/core/template-generator.fixture.js';
import { formatTable, measure } from './harness.js';

const limits = normalizeLimits({ maxTemplateNodes: 20_000 }).limits;
const table: string[][] = [['case', 'size', 'median ms', 'p95 ms']];
const results: Record<string, unknown>[] = [];
let sink = 0;

function record(name: string, size: number, run: () => void): void {
  const stats = measure(name, run, { minSamples: 5, timeBudgetMs: 1500 });
  table.push([name, String(size), stats.medianMs.toFixed(2), stats.p95Ms.toFixed(2)]);
  results.push({ name, size, medianMs: stats.medianMs, p95Ms: stats.p95Ms });
}

const rows: JsonValue[] = Array.from({ length: 100_000 }, (_, i) => ({
  id: `R${String(i)}`,
  name: `Item ${String(i)}`,
  quantity: (i % 9) + 1,
  price: i + 0.25,
  tags: ['a', 'b'],
  ...(i % 3 === 0 ? { note: 'x' } : {}),
}));
const data: JsonValue = { title: 'T', rows };

record('infer, default sampling (1,000 items per array)', 100_000, () => {
  sink += Object.keys(inferDataSchema(data)).length;
});
record('infer, full scan (100,000 items)', 100_000, () => {
  sink += Object.keys(inferDataSchema(data, { sampleLimit: 100_000 })).length;
});

const schema = inferDataSchema(data);
record('list binding paths', 1000, () => {
  sink += listBindingPaths(schema).length;
});

const { template, nodeCount } = generateTemplate(4);
if (!isValidTemplate(template, { limits })) throw new Error('invalid generated template');
record('check bindings on a generated template', nodeCount, () => {
  sink += checkBindings(template, schema, { limits }).length;
});

if (sink < 0) throw new Error('unreachable');
console.log(formatTable(table));
const directory = join(import.meta.dirname, '..', '..', 'validation', 'artifacts', 'benchmarks');
mkdirSync(directory, { recursive: true });
writeFileSync(
  join(directory, 'core-m13-schema-assist.json'),
  `${JSON.stringify({ node: process.version, platform: `${process.platform} ${process.arch}`, results }, null, 2)}\n`,
);
