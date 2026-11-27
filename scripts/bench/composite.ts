import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  expandComponents,
  isValidTemplate,
  normalizeLimits,
  type ComponentStore,
  type Template,
} from '../../src/core/index.js';
import { formatTable, measure } from './harness.js';

const limits = normalizeLimits({ maxTemplateNodes: 50_000 }).limits;

function component(index: number): Record<string, unknown> {
  return {
    schemaVersion: '1.0.0',
    body: [
      {
        id: 'box',
        type: 'stack',
        children: [
          { id: 'title', type: 'text', content: [{ path: '$props.title' }] },
          { id: 'main', type: 'slot', slot: 'main' },
          { id: `x${String(index)}`, type: 'divider' },
        ],
      },
    ],
  };
}

function hostWith(distinct: number, uses: number): Template {
  const imports = [];
  const body = [];
  for (let c = 0; c < distinct; c += 1) {
    imports.push({ alias: `c${String(c)}`, ref: `c${String(c)}@1.0.0` });
    for (let u = 0; u < uses; u += 1) {
      body.push({
        id: `n${String(c)}_${String(u)}`,
        type: 'component',
        ref: `c${String(c)}@1.0.0`,
        props: { title: `T${String(u)}` },
        slots: { main: [{ id: `s${String(c)}_${String(u)}`, type: 'text', content: ['x'] }] },
      });
    }
  }
  const template = { schemaVersion: '1.0.0', imports, body };
  if (!isValidTemplate(template, { limits })) throw new Error('invalid host');
  return template;
}

const table: string[][] = [['case', 'instances', 'expanded nodes', 'median ms']];
const results: Record<string, unknown>[] = [];
let sink = 0;

for (const [distinct, uses] of [
  [1, 2000],
  [200, 10],
] as const) {
  const host = hostWith(distinct, uses);
  const store: ComponentStore = {
    get(name) {
      return { template: component(Number(name.slice(1))) };
    },
  };
  const median = measure(
    'expand',
    () => {
      sink += expandComponents(host, { store, limits }).expanded.body.length;
    },
    { minSamples: 5, timeBudgetMs: 1500 },
  ).medianMs;
  const instances = distinct * uses;
  table.push([
    `${String(distinct)} components x ${String(uses)} uses`,
    String(instances),
    String(instances * 5),
    median.toFixed(2),
  ]);
  results.push({ distinct, uses, instances, medianMs: median });
}

if (sink < 0) throw new Error('unreachable');
console.log(formatTable(table));
const directory = join(import.meta.dirname, '..', '..', 'validation', 'artifacts', 'benchmarks');
mkdirSync(directory, { recursive: true });
writeFileSync(
  join(directory, 'core-m9-composite.json'),
  `${JSON.stringify({ node: process.version, platform: `${process.platform} ${process.arch}`, results }, null, 2)}\n`,
);
