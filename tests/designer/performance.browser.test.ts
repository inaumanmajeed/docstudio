import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launch, openDesigner } from './support.js';

const BUDGETS = {
  thousand: { loadMs: 5_000, commandP95Ms: 150, selectMs: 1_000, responsiveMs: 1_000 },
  tenThousand: { loadMs: 30_000, commandP95Ms: 1_000, selectMs: 5_000, responsiveMs: 3_000 },
} as const;

const measurements: Record<string, unknown> = {};

let browser: Browser;

beforeAll(async () => {
  browser = await launch();
});

afterAll(async () => {
  await browser.close();
  const dir = join(
    process.env['DOCSTUDIO_ARTIFACTS_DIR'] ?? join(tmpdir(), 'docstudio-validation-artifacts'),
    'designer',
  );
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'performance.json'), `${JSON.stringify(measurements, null, 2)}\n`);
});

function flatTemplate(count: number): unknown {
  const body: unknown[] = [];
  for (let i = 0; i < count; i += 1) {
    body.push({
      id: `t${String(i)}`,
      type: 'text',
      content: [`Row ${String(i)} `, { path: 'customer.name', fallback: '-' }],
    });
  }
  return { schemaVersion: '1.0.0', name: 'Large', body };
}

interface Run {
  readonly loadMs: number;
  readonly commandP95Ms: number;
  readonly selectMs: number;
  readonly responsiveMs: number;
  readonly longestTaskMs: number;
}

async function measure(page: Page, loadMs: number, last: string): Promise<Run> {
  await page.evaluate(() => {
    const tasks: number[] = [];
    Reflect.set(globalThis, '__tasks', tasks);
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) tasks.push(entry.duration);
    }).observe({ type: 'longtask', buffered: false });
  });
  const durations = await page.evaluate(() => {
    const editor = globalThis.__editor;
    const out: number[] = [];
    if (editor === undefined) return out;
    for (let i = 0; i < 20; i += 1) {
      const start = performance.now();
      editor.execute({
        kind: 'set',
        target: { kind: 'node', id: 't0' },
        path: ['content'],
        value: [`Edit ${String(i)}`],
      });
      out.push(performance.now() - start);
    }
    return out;
  });
  const sorted = [...durations].sort((a, b) => a - b);
  const commandP95Ms =
    sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)] ?? 0;
  const selectStart = Date.now();
  await page.evaluate((id) => {
    globalThis.__editor?.select([id]);
  }, last);
  await page.waitForSelector(`[data-selected="${last}"]`, { state: 'attached', timeout: 60_000 });
  const selectMs = Date.now() - selectStart;
  const responsiveStart = Date.now();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve();
          });
        }),
      ),
  );
  const responsiveMs = Date.now() - responsiveStart;
  const tasks = await page.evaluate(() => {
    const list: unknown = Reflect.get(globalThis, '__tasks');
    return Array.isArray(list) ? list.filter((v): v is number => typeof v === 'number') : [];
  });
  return {
    loadMs,
    commandP95Ms,
    selectMs,
    responsiveMs,
    longestTaskMs: tasks.length === 0 ? 0 : Math.max(...tasks),
  };
}

describe('designer performance', () => {
  it(
    'keeps a 1,000 node template interactive within the recorded budget',
    { timeout: 120_000, retry: 2 },
    async () => {
      const start = Date.now();
      const page = await openDesigner(browser, { template: flatTemplate(1000), data: {} });
      const loadMs = Date.now() - start;
      try {
        const run = await measure(page, loadMs, 't999');
        measurements['thousandNodes'] = { nodes: 1000, ...run, budget: BUDGETS.thousand };
        expect(run.loadMs).toBeLessThanOrEqual(BUDGETS.thousand.loadMs);
        expect(run.commandP95Ms).toBeLessThanOrEqual(BUDGETS.thousand.commandP95Ms);
        expect(run.selectMs).toBeLessThanOrEqual(BUDGETS.thousand.selectMs);
        expect(run.responsiveMs).toBeLessThanOrEqual(BUDGETS.thousand.responsiveMs);
      } finally {
        await page.close();
      }
    },
  );

  it(
    'degrades gracefully at 10,000 nodes when the host raises the limit',
    { timeout: 240_000, retry: 2 },
    async () => {
      const start = Date.now();
      const page = await openDesigner(browser, {
        template: flatTemplate(10_000),
        data: {},
        maxTemplateNodes: 20_000,
      });
      const loadMs = Date.now() - start;
      try {
        const run = await measure(page, loadMs, 't9999');
        measurements['tenThousandNodes'] = { nodes: 10_000, ...run, budget: BUDGETS.tenThousand };
        expect(run.loadMs).toBeLessThanOrEqual(BUDGETS.tenThousand.loadMs);
        expect(run.commandP95Ms).toBeLessThanOrEqual(BUDGETS.tenThousand.commandP95Ms);
        expect(run.selectMs).toBeLessThanOrEqual(BUDGETS.tenThousand.selectMs);
        expect(run.responsiveMs).toBeLessThanOrEqual(BUDGETS.tenThousand.responsiveMs);
      } finally {
        await page.close();
      }
    },
  );

  it(
    'refuses a 10,000 node template at the default limit without freezing the page',
    { timeout: 240_000, retry: 2 },
    async () => {
      const start = Date.now();
      const page = await openDesigner(browser, { template: flatTemplate(10_000), data: {} });
      const loadMs = Date.now() - start;
      try {
        const outcome = await page.evaluate(() => {
          const state = globalThis.__editor?.getState();
          return {
            errors: state?.diagnostics.filter((d) => d.severity === 'error').length ?? 0,
            codes: [...new Set((state?.diagnostics ?? []).map((d) => d.code))],
          };
        });
        const responsiveStart = Date.now();
        await page.evaluate(
          () =>
            new Promise<void>((resolve) => {
              requestAnimationFrame(() => {
                resolve();
              });
            }),
        );
        const responsiveMs = Date.now() - responsiveStart;
        measurements['tenThousandNodesDefaultLimit'] = { loadMs, responsiveMs, ...outcome };
        expect(outcome.errors).toBeGreaterThan(0);
        expect(responsiveMs).toBeLessThanOrEqual(BUDGETS.tenThousand.responsiveMs);
        expect(loadMs).toBeLessThanOrEqual(BUDGETS.tenThousand.loadMs);
      } finally {
        await page.close();
      }
    },
  );
});
