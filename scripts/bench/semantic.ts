import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeLimits } from '../../src/core/limits.js';
import { validateTemplateSemantics } from '../../src/core/validation/semantic.js';
import { isValidTemplate } from '../../src/core/validation/structure.js';
import { generateTemplate } from '../../src/core/template-generator.fixture.js';
import { formatTable, measure } from './harness.js';

const limits = normalizeLimits({ maxTemplateNodes: 20_000 }).limits;
const table: string[][] = [['case', 'nodes', 'median ms', 'p95 ms']];
const results: Record<string, unknown>[] = [];
let sink = 0;

for (const [label, depth] of [
  ['small template', 3],
  ['realistic template', 4],
  ['large template', 5],
] as const) {
  const { template, nodeCount } = generateTemplate(depth);
  if (!isValidTemplate(template, { limits })) throw new Error('generated template is not valid');
  const stats = measure(
    label,
    () => {
      sink += validateTemplateSemantics(template, { limits }).length;
    },
    { minSamples: 5, timeBudgetMs: 1500 },
  );
  table.push([
    `semantic: ${label}`,
    String(nodeCount),
    stats.medianMs.toFixed(2),
    stats.p95Ms.toFixed(2),
  ]);
  results.push({ label, nodeCount, medianMs: stats.medianMs, p95Ms: stats.p95Ms });
}

if (sink < 0) throw new Error('unreachable');
console.log(formatTable(table));
const directory = join(import.meta.dirname, '..', '..', 'validation', 'artifacts', 'benchmarks');
mkdirSync(directory, { recursive: true });
writeFileSync(
  join(directory, 'core-m7-semantic.json'),
  `${JSON.stringify({ node: process.version, platform: `${process.platform} ${process.arch}`, results }, null, 2)}\n`,
);
