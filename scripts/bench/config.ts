import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  createStyleResolver,
  resolveConfig,
  type ApplicationConfig,
  type Style,
  type StyledNode,
} from '../../src/core/index.js';
import { formatTable, measure } from './harness.js';

const NODES = 20_000;

function applicationWith(tokenCount: number, styleCount: number): ApplicationConfig {
  const tokens: Record<string, string | number> = {};
  for (let i = 0; i < tokenCount; i += 1) tokens[`t${String(i)}`] = i % 2 === 0 ? '#aabbcc' : i;
  const styles: Record<string, Style> = {};
  for (let i = 0; i < styleCount; i += 1) {
    styles[`s${String(i)}`] = { fontSize: 8 + (i % 8), color: { token: 't0' }, padding: [1, 2] };
  }
  return { tokens, styles, style: { fontSize: 10 }, locks: ['page.size', 'tokens.t1'] };
}

const table: string[][] = [['case', 'count', 'median ms', 'ns per item']];
const results: Record<string, unknown>[] = [];

function record(name: string, count: number, medianMs: number): void {
  table.push([name, String(count), medianMs.toFixed(2), ((medianMs * 1e6) / count).toFixed(0)]);
  results.push({ name, count, medianMs });
}

const small = applicationWith(20, 10);
const large = applicationWith(1000, 500);
record(
  'resolveConfig, 20 tokens and 10 styles',
  1,
  measure(
    'a',
    () =>
      void resolveConfig({ application: small, template: { config: { tokens: { extra: 'x' } } } }),
    {
      minSamples: 20,
      timeBudgetMs: 800,
    },
  ).medianMs,
);
record(
  'resolveConfig, 1,000 tokens and 500 styles',
  1,
  measure(
    'b',
    () =>
      void resolveConfig({ application: large, template: { config: { tokens: { extra: 'x' } } } }),
    {
      minSamples: 10,
      timeBudgetMs: 1500,
    },
  ).medianMs,
);

const { scope } = resolveConfig({ application: small });
const never = (): boolean => false;
let sink = 0;

const sharedReference: StyledNode[] = Array.from({ length: NODES }, () => ({ styleRef: 's3' }));
record(
  'style resolution, shared named style',
  NODES,
  measure(
    'c',
    () => {
      const resolver = createStyleResolver(scope);
      for (const node of sharedReference)
        sink += resolver.resolve(node, '/n', never).style.fontSize ?? 0;
    },
    { minSamples: 5, timeBudgetMs: 1500 },
  ).medianMs,
);

const ownStyle: StyledNode[] = Array.from({ length: NODES }, (_, i) => ({
  style: { fontSize: 9 + (i % 5), color: { token: 't0' }, border: { width: 1, color: '#000000' } },
}));
record(
  'style resolution, own style per node',
  NODES,
  measure(
    'd',
    () => {
      const resolver = createStyleResolver(scope);
      for (const node of ownStyle) sink += resolver.resolve(node, '/n', never).style.fontSize ?? 0;
    },
    { minSamples: 5, timeBudgetMs: 1500 },
  ).medianMs,
);

const conditional: StyledNode[] = Array.from({ length: NODES }, (_, i) => ({
  styleRef: 's2',
  style: { fontSize: 12 },
  styleWhen: [
    { when: i % 2 === 0, style: { color: '#ff0000' } },
    { when: i % 3 === 0, style: { fontWeight: 'bold' as const } },
  ],
}));
record(
  'style resolution, named style plus two conditions',
  NODES,
  measure(
    'e',
    () => {
      const resolver = createStyleResolver(scope);
      for (const node of conditional) {
        sink += resolver.resolve(node, '/n', (condition) => condition === true).style.fontSize ?? 0;
      }
    },
    { minSamples: 5, timeBudgetMs: 1500 },
  ).medianMs,
);

if (sink < 0) throw new Error('unreachable');
console.log(formatTable(table));
const directory = join(import.meta.dirname, '..', '..', 'validation', 'artifacts', 'benchmarks');
mkdirSync(directory, { recursive: true });
writeFileSync(
  join(directory, 'core-m4-config.json'),
  `${JSON.stringify({ node: process.version, platform: `${process.platform} ${process.arch}`, results }, null, 2)}\n`,
);
