import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { render } from '../../src/render/index.js';
import { compileTree, createTestService, testFonts } from '../../tests/pdf/support.js';
import { formatTable } from './harness.js';

function golden(name: string): unknown {
  const parsed: unknown = JSON.parse(
    readFileSync(join(import.meta.dirname, '..', '..', 'tests', 'golden', `${name}.json`), 'utf8'),
  );
  return parsed;
}

function reportTree(rows: number) {
  return compileTree({
    template: {
      schemaVersion: '1.0.0',
      page: {
        header: { height: 10, children: [{ id: 'h', type: 'text', content: ['Report header'] }] },
        footer: {
          height: 10,
          children: [{ id: 'f', type: 'pageNumber', format: 'Page {n} of {total}' }],
        },
      },
      body: [
        {
          id: 't',
          type: 'table',
          source: { path: 'rows' },
          columns: [
            { id: 'a', header: 'Ident', cell: { path: 'id' } },
            { id: 'b', header: 'Description', cell: { path: 'name' } },
            { id: 'c', header: 'Amount', cell: { path: 'qty' } },
          ],
        },
      ],
    },
    data: {
      rows: Array.from({ length: rows }, (_, i) => ({
        id: `ID${String(i)}`,
        name: `Item number ${String(i)} with a longer description`,
        qty: i,
      })),
    },
  });
}

const invoice = compileTree({ template: golden('invoice.template'), data: golden('invoice.data') });
const table: string[][] = [['case', 'jobs', 'total ms', 'ms per job']];
const results: Record<string, unknown>[] = [];

async function run(
  name: string,
  concurrency: number,
  jobs: number,
  tree: ReturnType<typeof reportTree>,
): Promise<void> {
  const service = createTestService({ concurrency, queueSize: jobs });
  try {
    const warm = await service.render({ rdt: tree });
    if (!warm.ok) throw new Error(JSON.stringify(warm.diagnostics));
    const started = performance.now();
    const outcomes = await Promise.all(
      Array.from({ length: jobs }, () => service.render({ rdt: tree })),
    );
    const total = performance.now() - started;
    if (!outcomes.every((o) => o.ok)) throw new Error('a job failed');
    table.push([name, String(jobs), total.toFixed(0), (total / jobs).toFixed(0)]);
    results.push({
      name,
      concurrency,
      jobs,
      totalMs: total,
      perJobMs: total / jobs,
      pages: warm.pages,
      bytes: warm.pdf.length,
    });
  } finally {
    await service.close();
  }
}

const started = performance.now();
const htmlRuns = 200;
for (let i = 0; i < htmlRuns; i += 1) render(invoice, { target: 'pdf', fonts: testFonts() });
const htmlMs = (performance.now() - started) / htmlRuns;
table.push([
  'render() to HTML only, invoice (embedded fonts)',
  String(htmlRuns),
  (htmlMs * htmlRuns).toFixed(0),
  htmlMs.toFixed(2),
]);
results.push({ name: 'html only', perJobMs: htmlMs });

await run('invoice, concurrency 1', 1, 10, invoice);
await run('invoice, concurrency 2', 2, 10, invoice);
await run('invoice, concurrency 4', 4, 10, invoice);
await run('500 row report, concurrency 1', 1, 3, reportTree(500));
await run('5,000 row report, concurrency 1', 1, 1, reportTree(5000));

console.log(formatTable(table));
const directory = join(import.meta.dirname, '..', '..', 'validation', 'artifacts', 'benchmarks');
mkdirSync(directory, { recursive: true });
writeFileSync(
  join(directory, 'phase2-pdf-service.json'),
  `${JSON.stringify({ node: process.version, platform: `${process.platform} ${process.arch}`, results }, null, 2)}\n`,
);
