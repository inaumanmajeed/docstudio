import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { compile, normalizeLimits } from '../../src/core/index.js';
import { formatTable, measure } from './harness.js';

const limits = normalizeLimits({ maxTemplateNodes: 20_000 }).limits;

function rowsOf(count: number): Record<string, unknown>[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `R${String(i)}`,
    name: `Item ${String(i)}`,
    quantity: (i % 9) + 1,
    price: ((i * 37) % 500) + 0.25,
    note: i % 4 === 0 ? null : 'ok',
  }));
}

const lineTotal = { fn: 'mul', args: [{ path: 'quantity' }, { path: 'price' }] };

const report = {
  schemaVersion: '1.0.0',
  styles: { title: { fontSize: 18, fontWeight: 'bold' } },
  page: {
    header: { height: 20, children: [{ id: 'h', type: 'text', content: [{ path: 'title' }] }] },
  },
  body: [
    { id: 'head', type: 'text', styleRef: 'title', content: ['Report: ', { path: 'title' }] },
    {
      id: 'items',
      type: 'table',
      source: { path: 'rows' },
      columns: [
        { id: 'id', header: 'Id', cell: { path: 'id' } },
        { id: 'name', header: 'Name', cell: { path: 'name' } },
        { id: 'qty', header: 'Qty', cell: { path: 'quantity' }, align: 'end' },
        {
          id: 'price',
          header: 'Price',
          cell: { fn: 'format', args: ['number', { path: 'price' }, 2] },
          align: 'end',
        },
        {
          id: 'total',
          header: 'Total',
          cell: { fn: 'format', args: ['number', lineTotal, 2] },
          align: 'end',
        },
        { id: 'note', header: 'Note', cell: { path: 'note', fallback: '-' } },
      ],
      footer: [
        {
          cells: [
            { text: 'Total', span: 4 },
            {
              expr: {
                fn: 'format',
                args: ['number', { fn: 'sum', args: [{ path: '$rows' }], of: lineTotal }, 2],
              },
            },
          ],
        },
      ],
    },
    {
      id: 'flagged',
      type: 'section',
      when: { fn: 'gt', args: [{ fn: 'count', args: [{ path: 'rows' }] }, 100] },
      children: [
        {
          id: 'rep',
          type: 'repeater',
          source: { path: 'flags' },
          children: [
            { id: 'flag', type: 'text', content: [{ path: '$index' }, ': ', { path: 'label' }] },
          ],
        },
      ],
    },
  ],
};

const table: string[][] = [['case', 'rows', 'median ms', 'p95 ms']];
const results: Record<string, unknown>[] = [];
let sink = 0;

for (const count of [500, 5000]) {
  const data = {
    title: 'Quarterly',
    rows: rowsOf(count),
    flags: Array.from({ length: 50 }, (_, i) => ({ label: `Flag ${String(i)}` })),
  };
  for (const [label, extra] of [
    ['default (tree hash on)', {}],
    ['tree hash off', { hash: { tree: false } }],
    ['tree and data hash on', { hash: { tree: true, data: true } }],
    ['trace on', { trace: true }],
  ] as const) {
    const stats = measure(
      'compile',
      () => {
        const result = compile({ template: report, data, limits, ...extra });
        sink += result.tree?.body.length ?? 0;
        if (!result.ok) throw new Error(JSON.stringify(result.diagnostics.slice(0, 3)));
      },
      { minSamples: 5, timeBudgetMs: 2500 },
    );
    table.push([label, String(count), stats.medianMs.toFixed(2), stats.p95Ms.toFixed(2)]);
    results.push({ label, rows: count, medianMs: stats.medianMs, p95Ms: stats.p95Ms });
  }
}

if (sink < 0) throw new Error('unreachable');
console.log(formatTable(table));
const directory = join(import.meta.dirname, '..', '..', 'validation', 'artifacts', 'benchmarks');
mkdirSync(directory, { recursive: true });
writeFileSync(
  join(directory, 'core-m10-compile.json'),
  `${JSON.stringify({ node: process.version, platform: `${process.platform} ${process.arch}`, results }, null, 2)}\n`,
);
