import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { canonicalize } from '../../src/core/canonical.js';
import { hashValue } from '../../src/core/hash.js';
import { generateTemplate } from '../../src/core/template-generator.fixture.js';
import { formatTable, measure, type BenchStats } from './harness.js';

const SIZES: readonly (readonly [string, number])[] = [
  ['small template', 3],
  ['realistic template', 4],
  ['large template', 5],
  ['stress template', 6],
];

const results: Record<string, unknown>[] = [];
const rows: string[][] = [['case', 'nodes', 'KiB', 'median ms', 'p95 ms', 'MB/s']];

function record(label: string, nodes: number, bytes: number, stats: BenchStats): void {
  const throughput = bytes / 1_048_576 / (stats.medianMs / 1000);
  rows.push([
    `${label}: ${stats.name}`,
    String(nodes),
    String(Math.round(bytes / 1024)),
    stats.medianMs.toFixed(3),
    stats.p95Ms.toFixed(3),
    throughput.toFixed(1),
  ]);
  results.push({
    label,
    name: stats.name,
    nodes,
    bytes,
    medianMs: stats.medianMs,
    p95Ms: stats.p95Ms,
    samples: stats.samples,
  });
}

for (const [label, depth] of SIZES) {
  const { template, nodeCount } = generateTemplate(depth);
  const bytes = JSON.stringify(template).length;
  record(
    label,
    nodeCount,
    bytes,
    measure('canonicalize to string', () => void canonicalize(template)),
  );
  record(
    label,
    nodeCount,
    bytes,
    measure('hashValue (streaming)', () => void hashValue(template)),
  );
  record(
    label,
    nodeCount,
    bytes,
    measure('baseline JSON.stringify', () => void JSON.stringify(template)),
  );
  record(
    label,
    nodeCount,
    bytes,
    measure('baseline stringify + node:crypto', () => {
      createHash('sha256').update(JSON.stringify(template)).digest('hex');
    }),
  );
}

console.log(formatTable(rows));
const directory = join(import.meta.dirname, '..', '..', 'validation', 'artifacts', 'benchmarks');
mkdirSync(directory, { recursive: true });
writeFileSync(
  join(directory, 'core-m1.json'),
  `${JSON.stringify({ node: process.version, platform: `${process.platform} ${process.arch}`, results }, null, 2)}\n`,
);
