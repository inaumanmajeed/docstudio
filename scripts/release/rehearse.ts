import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
import { evaluateRelease } from './readiness.js';

interface Row {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

const rows: Row[] = [];
function check(name: string, ok: boolean, detail = ''): void {
  rows.push({ name, ok, detail });
  process.stdout.write(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : `: ${detail}`}\n`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function run(command: string, args: string[], cwd: string): string {
  return execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function walk(directory: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) found.push(...walk(path));
    else found.push(path);
  }
  return found;
}

const root = run('git', ['rev-parse', '--show-toplevel'], process.cwd()).trim();
const work = mkdtempSync(join(tmpdir(), 'ds-rehearse-'));
const VERSION = '0.1.0';

function stage(): string {
  const directory = join(work, 'stage');
  mkdirSync(directory);
  cpSync(join(root, 'dist'), join(directory, 'dist'), { recursive: true });
  cpSync(join(root, 'README.md'), join(directory, 'README.md'));
  cpSync(join(root, 'LICENSE'), join(directory, 'LICENSE'));
  const manifest: unknown = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  if (!isRecord(manifest)) throw new Error('package.json is not an object');
  const next: Record<string, unknown> = { ...manifest, version: VERSION };
  for (const key of ['private', 'devDependencies', 'scripts', 'packageManager']) {
    Reflect.deleteProperty(next, key);
  }
  writeFileSync(join(directory, 'package.json'), `${JSON.stringify(next, null, 2)}\n`);
  return directory;
}

function documentedExports(): Record<string, readonly string[]> {
  const parsed: unknown = JSON.parse(
    readFileSync(join(root, 'docs', 'center', 'api.generated.json'), 'utf8'),
  );
  const result: Record<string, string[]> = {};
  if (!isRecord(parsed)) return result;
  for (const [module, symbols] of Object.entries(parsed)) {
    if (!Array.isArray(symbols)) continue;
    result[module] = symbols.flatMap((entry: unknown) =>
      isRecord(entry) &&
      typeof entry['name'] === 'string' &&
      entry['kind'] !== 'interface' &&
      entry['kind'] !== 'type'
        ? [entry['name']]
        : [],
    );
  }
  return result;
}

async function main(): Promise<void> {
  process.stdout.write('rehearsal: building\n');
  run('pnpm', ['run', 'build'], root);
  const directory = stage();
  const packed = run('npm', ['pack', '--json', '--pack-destination', work], directory);
  const parsed: unknown = JSON.parse(packed);
  const info: unknown = Array.isArray(parsed) ? parsed[0] : undefined;
  if (!isRecord(info) || typeof info['filename'] !== 'string' || !Array.isArray(info['files'])) {
    throw new Error('unexpected npm pack output');
  }
  const files = info['files'].flatMap((entry: unknown) =>
    isRecord(entry) && typeof entry['path'] === 'string' ? [entry['path']] : [],
  );
  const tarball = join(work, info['filename']);
  const manifest: unknown = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));
  const report = evaluateRelease({ manifest, files });
  for (const entry of report.checks)
    check(`release: ${entry.name}`, entry.ok, entry.ok ? '' : entry.detail);
  check(
    'release: no open owner decisions in strict mode',
    report.blockers.length === 0,
    report.blockers.map((entry) => entry.name).join(', '),
  );
  check(
    'package name and version',
    isRecord(manifest) && manifest['name'] === 'docstudio' && manifest['version'] === VERSION,
  );
  check(
    'license is MIT with the owner as copyright holder',
    isRecord(manifest) &&
      manifest['license'] === 'MIT' &&
      readFileSync(join(directory, 'LICENSE'), 'utf8').includes('Copyright (c) 2026 Nauman Majeed'),
  );
  const size = typeof info['size'] === 'number' ? info['size'] : 0;
  const unpacked = typeof info['unpackedSize'] === 'number' ? info['unpackedSize'] : 0;
  check(
    'tarball size',
    size < 400_000,
    `${String(size)} bytes packed, ${String(unpacked)} unpacked, ${String(files.length)} files`,
  );

  const leaks: string[] = [];
  for (const file of walk(join(directory, 'dist'))) {
    const text = readFileSync(file, 'utf8');
    if (/\/Users\/|PDFBUILDER|node_modules\/\.pnpm|C:\\\\Users/.test(text))
      leaks.push(file.replace(directory, ''));
  }
  check('no workspace paths leak into the build', leaks.length === 0, leaks.slice(0, 3).join(', '));
  const maps = files.filter((path) => path.endsWith('.map'));
  check('source map policy', true, `${String(maps.length)} source map files published`);

  const consumer = join(work, 'consumer');
  mkdirSync(consumer);
  writeFileSync(
    join(consumer, 'package.json'),
    JSON.stringify({
      name: 'consumer',
      private: true,
      type: 'module',
      dependencies: {
        '@dnd-kit/core': '6.3.1',
        playwright: '1.65.1',
        react: '19.3.1',
        'react-dom': '19.3.1',
        '@types/react': '19.3.3',
        '@types/node': '24.19.4',
        typescript: '6.0.3',
      },
    }),
  );
  run('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts', tarball], consumer);
  const installed = join(consumer, 'node_modules', 'docstudio');
  check(
    'consumer installs the tarball outside the workspace',
    existsSync(join(installed, 'package.json')),
  );
  const dependencies =
    isRecord(manifest) && isRecord(manifest['dependencies'])
      ? Object.keys(manifest['dependencies'])
      : [];
  check(
    'runtime dependencies are only the declared one',
    dependencies.join(',') === '@cfworker/json-schema',
    dependencies.join(','),
  );

  const documented = documentedExports();
  const script = `
    const documented = ${JSON.stringify(documented)};
    const missing = [];
    for (const [module, names] of Object.entries(documented)) {
      const loaded = await import('docstudio/' + module);
      for (const name of names) if (!(name in loaded)) missing.push(module + '.' + name);
    }
    const root = await import('docstudio');
    console.log(JSON.stringify({ missing, rootCount: Object.keys(root).length }));
  `;
  writeFileSync(join(consumer, 'exports.mjs'), script);
  const exportsOut = run('node', ['exports.mjs'], consumer);
  const exportsResult: unknown = JSON.parse(exportsOut);
  const missing =
    isRecord(exportsResult) && Array.isArray(exportsResult['missing'])
      ? exportsResult['missing']
      : ['unreadable'];
  check(
    'every documented export exists at run time',
    missing.length === 0,
    missing.slice(0, 5).join(', '),
  );

  const sources = join(consumer, 'docs-examples');
  mkdirSync(sources);
  const examplesDirectory = join(root, 'examples', 'docs', 'src');
  const names = readdirSync(examplesDirectory).filter((name) => /\.tsx?$/.test(name));
  for (const name of names) {
    const text = readFileSync(join(examplesDirectory, name), 'utf8').replace(
      /'\.\.\/\.\.\/\.\.\/src\/(core|render|designer|pdf|server)\/index\.js'/g,
      "'docstudio/$1'",
    );
    writeFileSync(join(sources, name), text);
  }
  writeFileSync(
    join(consumer, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        target: 'ES2023',
        module: 'NodeNext',
        moduleResolution: 'NodeNext',
        lib: ['ES2023', 'DOM'],
        jsx: 'react-jsx',
        strict: true,
        noEmit: true,
        skipLibCheck: false,
        types: ['node'],
      },
      include: ['docs-examples'],
    }),
  );
  let typed = true;
  let typeDetail = '';
  try {
    run('npx', ['tsc', '-p', 'tsconfig.json'], consumer);
  } catch (error) {
    typed = false;
    typeDetail =
      error instanceof Error ? error.message.split('\n').slice(0, 6).join(' | ') : 'tsc failed';
  }
  check('documentation examples type check against the packaged declarations', typed, typeDetail);
  const runner = `
    import { readdirSync } from 'node:fs';
    const results = [];
    for (const name of readdirSync('docs-examples').filter((n) => n.endsWith('.ts'))) {
      const module = await import('./docs-examples/' + name);
      if (typeof module.run === 'function' && module.run.length === 0) {
        try { await module.run(); results.push(name + ':ok'); } catch (error) { results.push(name + ':FAILED ' + String(error)); }
      }
    }
    console.log(JSON.stringify(results));
  `;
  writeFileSync(join(consumer, 'run-examples.mjs'), runner);
  let ranDetail: string;
  let ran: boolean;
  try {
    const out = run('npx', ['tsx', 'run-examples.mjs'], consumer);
    const parsedOut: unknown = JSON.parse(out.trim().split('\n').pop() ?? '[]');
    const list = Array.isArray(parsedOut) ? parsedOut.map(String) : [];
    ran = list.every((entry) => entry.endsWith(':ok'));
    ranDetail = `${String(list.length)} examples executed${ran ? '' : `: ${list.filter((entry) => !entry.endsWith(':ok')).join('; ')}`}`;
  } catch (error) {
    ran = false;
    ranDetail =
      error instanceof Error ? error.message.split('\n').slice(0, 4).join(' | ') : 'failed';
  }
  check('documentation examples run against the packaged build', ran, ranDetail);

  for (const entry of ['core', 'render', 'pdf']) {
    const result = await build({
      stdin: {
        contents: `export * from 'docstudio/${entry}';`,
        resolveDir: consumer,
        loader: 'js',
      },
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'browser',
      minify: true,
      external: ['react', 'react-dom', 'playwright', '@dnd-kit/core'],
      logLevel: 'silent',
    });
    const text = result.outputFiles.map((file) => file.text).join('');
    const bad = ['react', 'playwright', 'node:', '@dnd-kit'].filter(
      (needle) => text.includes(`"${needle}`) || text.includes(`from"${needle}`),
    );
    check(
      `browser bundle of docstudio/${entry} has no React, Playwright or Node imports`,
      bad.length === 0,
      `${String(text.length)} bytes, ${bad.join(',')}`,
    );
  }
  const serverBrowser = await build({
    stdin: { contents: "import 'docstudio/server';", resolveDir: consumer, loader: 'js' },
    bundle: true,
    write: false,
    platform: 'browser',
    format: 'esm',
    logLevel: 'silent',
  }).then(
    () => 'resolved',
    () => 'refused',
  );
  check('docstudio/server is refused in a browser bundle', serverBrowser === 'refused');
  const total = statSync(tarball).size;
  check('tarball file written', total > 0, tarball);
  rmSync(join(consumer, 'node_modules'), { recursive: true, force: true });
  writeFileSync(
    join(root, 'validation', 'artifacts', 'tmp', 'release-rehearsal.json'),
    JSON.stringify(rows, null, 2),
  );
  const failed = rows.filter((entry) => !entry.ok);
  process.stdout.write(
    `\nrehearsal: ${String(rows.length - failed.length)}/${String(rows.length)} checks passed\n`,
  );
  rmSync(work, { recursive: true, force: true });
  process.exitCode = failed.length === 0 ? 0 : 1;
}

await main();
