import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const PORT = process.env.LIGHTHOUSE_PORT ?? '3200';
const ORIGIN = `http://localhost:${PORT}`;
const PAGES = [
  '/',
  '/features',
  '/features/visual-designer',
  '/examples/invoice',
  '/docs/getting-started/quick-start',
  '/docs/api/root',
  '/articles/how-to-generate-dynamic-pdfs-in-react',
];
const FORM_FACTORS = ['mobile', 'desktop'] as const;
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo'] as const;
const THRESHOLD = 90;
const root = join(import.meta.dirname, '..');
const reports = join(root, 'lighthouse-reports');

async function waitForServer(): Promise<void> {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      if ((await fetch(`${ORIGIN}/robots.txt`)).ok) return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('the server did not start');
}

function readScores(file: string): Record<string, number> {
  const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
  const result: Record<string, number> = {};
  if (typeof parsed !== 'object' || parsed === null) return result;
  const categories: unknown = Reflect.get(parsed, 'categories');
  if (typeof categories !== 'object' || categories === null) return result;
  for (const key of CATEGORIES) {
    const category: unknown = Reflect.get(categories, key);
    const score: unknown =
      typeof category === 'object' && category !== null
        ? Reflect.get(category, 'score')
        : undefined;
    result[key] = typeof score === 'number' ? Math.round(score * 100) : -1;
  }
  return result;
}

async function main(): Promise<void> {
  mkdirSync(reports, { recursive: true });
  const env = { ...process.env, NEXT_PUBLIC_SITE_URL: ORIGIN };
  if (process.env.LIGHTHOUSE_SKIP_BUILD !== 'true') {
    execFileSync('npx', ['next', 'build'], { cwd: root, env, stdio: 'ignore' });
  }
  const server: ChildProcess = spawn('npx', ['next', 'start', '--port', PORT], {
    cwd: root,
    env,
    stdio: 'ignore',
  });
  const rows: string[] = [];
  let failed = false;
  try {
    await waitForServer();
    const chromePath = chromium.executablePath();
    for (const factor of FORM_FACTORS) {
      for (const path of PAGES) {
        const name = `${factor}-${path === '/' ? 'home' : path.slice(1).replaceAll('/', '_')}`;
        const output = join(reports, `${name}.json`);
        const args = [
          'lighthouse',
          `${ORIGIN}${path}`,
          '--output=json',
          `--output-path=${output}`,
          '--quiet',
          `--chrome-path=${chromePath}`,
          '--chrome-flags=--headless=new --no-sandbox',
          `--only-categories=${CATEGORIES.join(',')}`,
        ];
        if (factor === 'desktop') args.push('--preset=desktop');
        execFileSync('npx', args, { cwd: root, stdio: 'ignore' });
        const scores = readScores(output);
        const line = `${factor.padEnd(8)} ${path.padEnd(48)} perf ${String(scores.performance)} a11y ${String(scores.accessibility)} bp ${String(scores['best-practices'])} seo ${String(scores.seo)}`;
        rows.push(line);
        console.log(line);
        if (Object.values(scores).some((score) => score < THRESHOLD)) failed = true;
      }
    }
  } finally {
    server.kill();
  }
  writeFileSync(join(reports, 'summary.txt'), `${rows.join('\n')}\n`);
  if (failed) {
    console.error(`one or more scores are below ${String(THRESHOLD)}`);
    process.exit(1);
  }
  console.log(`all scores are ${String(THRESHOLD)} or higher`);
}

await main();
