import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeLimits } from '../../src/core/limits.js';
import { corruptFirstChild } from '../../src/core/json-test-helpers.fixture.js';
import { generateTemplate } from '../../src/core/template-generator.fixture.js';
import { validateTemplateStructure } from '../../src/core/validation/structure.js';
import { formatTable, measure } from './harness.js';

const limits = normalizeLimits({ maxTemplateNodes: 20_000 }).limits;
const rows: string[][] = [['case', 'nodes', 'KiB', 'median ms', 'p95 ms']];
const results: Record<string, unknown>[] = [];

for (const [label, depth] of [
  ['small template', 3],
  ['realistic template', 4],
  ['large template', 5],
] as const) {
  const { template, nodeCount } = generateTemplate(depth);
  const kib = Math.round(JSON.stringify(template).length / 1024);
  const valid = measure('valid', () => void validateTemplateStructure(template, { limits }), {
    minSamples: 5,
    timeBudgetMs: 1500,
  });
  rows.push([
    `${label}: valid`,
    String(nodeCount),
    String(kib),
    valid.medianMs.toFixed(2),
    valid.p95Ms.toFixed(2),
  ]);
  results.push({
    label,
    case: 'valid',
    nodes: nodeCount,
    kib,
    medianMs: valid.medianMs,
    p95Ms: valid.p95Ms,
  });
  if (depth === 4) {
    const broken = corruptFirstChild(template);
    const invalid = measure('one error', () => void validateTemplateStructure(broken, { limits }), {
      minSamples: 5,
      timeBudgetMs: 1500,
    });
    rows.push([
      `${label}: one error`,
      String(nodeCount),
      String(kib),
      invalid.medianMs.toFixed(2),
      invalid.p95Ms.toFixed(2),
    ]);
    results.push({
      label,
      case: 'one error',
      nodes: nodeCount,
      kib,
      medianMs: invalid.medianMs,
      p95Ms: invalid.p95Ms,
    });
  }
}

console.log(formatTable(rows));
const directory = join(import.meta.dirname, '..', '..', 'validation', 'artifacts', 'benchmarks');
mkdirSync(directory, { recursive: true });
writeFileSync(
  join(directory, 'core-m2-validation.json'),
  `${JSON.stringify({ node: process.version, platform: `${process.platform} ${process.arch}`, results }, null, 2)}\n`,
);
