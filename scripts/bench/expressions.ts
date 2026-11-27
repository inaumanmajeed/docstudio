import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createEvaluator, parseExpression, type JsonValue } from '../../src/core/index.js';
import { evaluate as g6Evaluate, parseExpr } from '../../validation/g6-expressions/engine.js';
import { formatTable, measure } from './harness.js';

interface Row {
  readonly [key: string]: JsonValue;
  readonly quantity: number;
  readonly price: string;
}

function makeRows(count: number): Row[] {
  const rows: Row[] = [];
  for (let i = 0; i < count; i += 1) {
    rows.push({
      quantity: (i % 9) + 1,
      price: `${String((i * 37) % 500)}.${String(10 + (i % 90))}`,
    });
  }
  return rows;
}

const lineTotal = {
  fn: 'round',
  args: [
    { fn: 'mul', args: [{ path: 'quantity' }, { fn: 'number', args: [{ path: 'price' }] }] },
    2,
  ],
};
const footer = { fn: 'sum', args: [{ path: '$rows' }], of: lineTotal };
const style = { fn: 'if', args: [{ fn: 'gt', args: [{ path: 'quantity' }, 5] }, 'red', 'black'] };

const rows: [string, string][] = [];
let sink = 0;
const table: string[][] = [['case', 'rows', 'median ms', 'ns per row']];
const results: Record<string, unknown>[] = [];

function record(label: string, name: string, count: number, medianMs: number): void {
  table.push([
    `${label}: ${name}`,
    String(count),
    medianMs.toFixed(2),
    ((medianMs * 1e6) / count).toFixed(0),
  ]);
  results.push({ label, name, rows: count, medianMs });
  rows.push([label, name]);
}

for (const count of [10_000, 100_000]) {
  const data = makeRows(count);
  const root: JsonValue = { rows: data };
  const evaluator = createEvaluator();

  const perRow = parseExpression(lineTotal).expression;
  const g6PerRow = parseExpr(lineTotal).expr;
  if (perRow === undefined || g6PerRow === undefined) throw new Error('parse failed');
  const scopeOf = (item: JsonValue): Parameters<typeof evaluator.evaluate>[1] => ({
    root,
    current: item,
  });
  const g6ScopeOf = (item: JsonValue) => ({ root, current: item });

  record(
    'per-row line total',
    'compiled evaluator',
    count,
    measure(
      'c',
      () => {
        for (const item of data) evaluator.evaluate(perRow, scopeOf(item));
      },
      { minSamples: 5, timeBudgetMs: 1500 },
    ).medianMs,
  );
  record(
    'per-row line total',
    'G6 engine',
    count,
    measure(
      'g',
      () => {
        for (const item of data) g6Evaluate(g6PerRow, g6ScopeOf(item));
      },
      { minSamples: 3, timeBudgetMs: 1500 },
    ).medianMs,
  );
  record(
    'per-row line total',
    'native JavaScript',
    count,
    measure(
      'n',
      () => {
        for (const item of data) sink += Math.round(item.quantity * Number(item.price) * 100) / 100;
      },
      { minSamples: 5, timeBudgetMs: 1500 },
    ).medianMs,
  );

  const styleExpression = parseExpression(style).expression;
  if (styleExpression === undefined) throw new Error('parse failed');
  record(
    'per-row conditional style',
    'compiled evaluator',
    count,
    measure(
      's',
      () => {
        for (const item of data) evaluator.evaluate(styleExpression, scopeOf(item));
      },
      { minSamples: 5, timeBudgetMs: 1500 },
    ).medianMs,
  );

  const footerExpression = parseExpression(footer).expression;
  const g6Footer = parseExpr(footer).expr;
  if (footerExpression === undefined || g6Footer === undefined) throw new Error('parse failed');
  const footerScope = { root, current: root, rows: data };
  record(
    'footer sum over rows',
    'compiled evaluator',
    count,
    measure(
      'f',
      () => {
        evaluator.evaluate(footerExpression, footerScope);
      },
      { minSamples: 5, timeBudgetMs: 1500 },
    ).medianMs,
  );
  record(
    'footer sum over rows',
    'G6 engine',
    count,
    measure(
      'fg',
      () => {
        g6Evaluate(g6Footer, { root, current: root, rows: data });
      },
      { minSamples: 3, timeBudgetMs: 1500 },
    ).medianMs,
  );
}

record(
  'parse',
  'invoice-sized expression, 10,000 parses',
  10_000,
  measure(
    'p',
    () => {
      for (let i = 0; i < 10_000; i += 1) parseExpression(footer);
    },
    { minSamples: 5, timeBudgetMs: 1500 },
  ).medianMs,
);

console.log(formatTable(table));
if (sink < 0) throw new Error('unreachable');
const directory = join(import.meta.dirname, '..', '..', 'validation', 'artifacts', 'benchmarks');
mkdirSync(directory, { recursive: true });
writeFileSync(
  join(directory, 'core-m3-expressions.json'),
  `${JSON.stringify({ node: process.version, platform: `${process.platform} ${process.arch}`, results }, null, 2)}\n`,
);
