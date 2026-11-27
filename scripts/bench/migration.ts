import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeLimits } from '../../src/core/limits.js';
import { migrate } from '../../src/core/migration/migrate.js';
import { TITLE_TO_NAME } from '../../src/core/migration/migrations.fixture.js';
import { createMigrationRegistry } from '../../src/core/migration/registry.js';
import { generateTemplate } from '../../src/core/template-generator.fixture.js';
import { formatTable, measure } from './harness.js';

const limits = normalizeLimits({ maxTemplateNodes: 20_000 }).limits;
const registry = createMigrationRegistry([TITLE_TO_NAME]);
const table: string[][] = [['case', 'nodes', 'median ms', 'p95 ms']];
const results: Record<string, unknown>[] = [];
let sink = 0;

for (const [label, depth] of [
  ['small template', 3],
  ['realistic template', 4],
  ['large template', 5],
] as const) {
  const { template, nodeCount } = generateTemplate(depth);
  const legacy = { ...template, schemaVersion: '0.9.0', title: 'Legacy' };
  const stats = measure(
    label,
    () => {
      sink += migrate(legacy, { registry, limits }).applied.length;
    },
    { minSamples: 5, timeBudgetMs: 1500 },
  );
  table.push([
    `one-step migration: ${label}`,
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
  join(directory, 'core-m8-migration.json'),
  `${JSON.stringify({ node: process.version, platform: `${process.platform} ${process.arch}`, results }, null, 2)}\n`,
);
