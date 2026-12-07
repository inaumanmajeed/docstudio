import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { publint } from 'publint';
import { formatMessage } from 'publint/utils';

interface CheckResult {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

const results: CheckResult[] = [];
function check(name: string, ok: boolean, detail = ''): void {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail.length > 0 ? `: ${detail}` : ''}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function run(command: string, args: string[], cwd: string): string {
  return execFileSync(command, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const work = mkdtempSync(join(tmpdir(), 'ds-package-check-'));
const MODULE_IDS = ['ds:core', 'ds:render', 'ds:designer', 'ds:pdf', 'ds:server'] as const;

async function main(): Promise<void> {
  console.log('package check: building');
  run('pnpm', ['run', 'build'], root);

  const packOut = run('npm', ['pack', '--json', '--pack-destination', work], root);
  const packed: unknown = JSON.parse(packOut);
  const info: unknown = Array.isArray(packed) ? packed[0] : undefined;
  if (!isRecord(info) || typeof info['filename'] !== 'string' || !Array.isArray(info['files'])) {
    throw new Error('unexpected npm pack output');
  }
  const filePaths = info['files'].flatMap((f: unknown) =>
    isRecord(f) && typeof f['path'] === 'string' ? [f['path']] : [],
  );
  const tarball = join(work, info['filename']);
  const stray = filePaths.filter(
    (p) => !(p.startsWith('dist/') || p === 'package.json' || p === 'README.md' || p === 'LICENSE'),
  );
  check(
    'tarball contains only dist, package.json, README, LICENSE',
    stray.length === 0,
    stray.join(', '),
  );
  check(
    'tarball has no tests or sources',
    !filePaths.some((p) => /\.(test|bench|fixture)\./.test(p) || p.startsWith('src/')),
  );
  const size = typeof info['size'] === 'number' ? info['size'] : 0;
  const unpacked = typeof info['unpackedSize'] === 'number' ? info['unpackedSize'] : 0;

  const lint = await publint({ pkgDir: root, level: 'suggestion', strict: true });
  const lintMessages = lint.messages.map((m) => formatMessage(m, lint.pkg) ?? m.code);
  check('publint reports no problems', lintMessages.length === 0, lintMessages.join(' | '));

  const consumer = join(work, 'consumer');
  mkdirSync(consumer);
  writeFileSync(
    join(consumer, 'package.json'),
    JSON.stringify({ name: 'consumer', private: true, type: 'module' }),
  );
  run('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts', tarball], consumer);
  const installed = join(consumer, 'node_modules');
  const installedNames = readdirSync(installed).filter(
    (n) => !n.startsWith('.') && n !== 'docstudio',
  );
  check(
    'install pulls only the approved runtime dependency and no peers',
    JSON.stringify(installedNames) === JSON.stringify(['@cfworker']) &&
      existsSync(join(installed, '@cfworker', 'json-schema')) &&
      !['react', 'react-dom', 'playwright', 'playwright-core'].some((d) =>
        existsSync(join(installed, d)),
      ),
    installedNames.join(', '),
  );
  run(
    'npm',
    [
      'install',
      '--no-save',
      '--no-audit',
      '--no-fund',
      '--ignore-scripts',
      'react@19.3.1',
      'react-dom@19.3.1',
      '@dnd-kit/core@6.3.1',
      '@types/react@19.3.3',
      '@types/react-dom@19.3.0',
    ],
    consumer,
  );

  writeFileSync(
    join(consumer, 'runtime.mjs'),
    `const entries = ['', '/core', '/render', '/designer', '/pdf', '/server'];
const out = {};
for (const e of entries) {
  const m = await import('docstudio' + e);
  out[e === '' ? 'root' : e.slice(1)] = Object.keys(m).sort();
}
const failures = {};
for (const bad of ['/dist/core/index.js', '/src/core/index.ts', '/nope']) {
  try { await import('docstudio' + bad); failures[bad] = 'resolved'; }
  catch (e) { failures[bad] = e.code ?? 'error'; }
}
const rootEntry = await import('docstudio');
const { renderDocument } = rootEntry;
const rendered = renderDocument(
  { schemaVersion: '1.0.0', body: [{ id: 'a', type: 'text', content: ['Hi ', { path: 'name' }] }] },
  { name: 'Ada' },
);
const broken = renderDocument({ nonsense: true }, {});
const consumerChecks = {
  renderOk: rendered.ok && rendered.html.includes('<bdi>Ada</bdi>'),
  renderBroken: broken.ok === false && broken.html === '',
  rootHasRenderDocument: typeof rootEntry.renderDocument === 'function',
};
process.stdout.write(JSON.stringify({ out, failures, consumerChecks }));
`,
  );
  const runtimeRaw: unknown = JSON.parse(run('node', ['runtime.mjs'], consumer));
  const runtime = isRecord(runtimeRaw) ? runtimeRaw : {};
  const out = isRecord(runtime['out']) ? runtime['out'] : {};
  const failures = isRecord(runtime['failures']) ? runtime['failures'] : {};
  const consumerChecks = isRecord(runtime['consumerChecks']) ? runtime['consumerChecks'] : {};
  check(
    'renderDocument works from the packed package in Node',
    consumerChecks['renderOk'] === true &&
      consumerChecks['renderBroken'] === true &&
      consumerChecks['rootHasRenderDocument'] === true,
  );
  check(
    'every subpath resolves in Node',
    ['root', 'core', 'render', 'designer', 'pdf', 'server'].every((k) => Array.isArray(out[k])),
  );
  const names = (key: string): string[] => {
    const value = out[key];
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  };
  check(
    'the packed entries export the 0.2.0 helpers and none of the removed internals',
    names('root').includes('renderDocument') &&
      !names('render').includes('renderDocument') &&
      names('pdf').includes('printHtml') &&
      names('designer').includes('Designer') &&
      !['planCommand', 'resolveDrop', 'moveFrame', 'nodeFields'].some((name) =>
        names('designer').some((entry) => entry === name),
      ),
  );
  const expectedRoot = [
    ...new Set([...names('core'), ...names('render'), 'renderDocument']),
  ].sort();
  check(
    'root entry exposes exactly the core and render exports and renderDocument',
    JSON.stringify(names('root')) === JSON.stringify(expectedRoot),
    `${String(names('root').length)} names`,
  );
  check(
    'root entry exposes no designer, pdf or server exports',
    !names('root').some(
      (n) =>
        names('designer').includes(n) || names('server').includes(n) || names('pdf').includes(n),
    ),
  );
  check(
    'internal files and unknown subpaths are not importable',
    Object.values(failures).every((v) => v !== 'resolved'),
    JSON.stringify(failures),
  );

  writeFileSync(
    join(consumer, 'types.ts'),
    `import { CORE_MODULE_ID } from 'docstudio/core';
import { RENDER_MODULE_ID } from 'docstudio/render';
import { DESIGNER_MODULE_ID } from 'docstudio/designer';
import { PDF_MODULE_ID } from 'docstudio/pdf';
import { SERVER_MODULE_ID } from 'docstudio/server';
import { CORE_MODULE_ID as ROOT_CORE } from 'docstudio';

export const ids: readonly string[] = [
  CORE_MODULE_ID, RENDER_MODULE_ID, DESIGNER_MODULE_ID, PDF_MODULE_ID, SERVER_MODULE_ID, ROOT_CORE,
];
`,
  );
  writeFileSync(
    join(consumer, 'actions.tsx'),
    `import { Designer, type DesignerActions, type DocumentPayload } from 'docstudio/designer';
import { renderDocument, type RenderedDocument } from 'docstudio';
import { printHtml as printFromPdf } from 'docstudio/pdf';

const actions: DesignerActions = { view: true, print: false, submit: { label: 'Save' } };
const save = async (payload: DocumentPayload): Promise<void> => {
  const { template, data } = payload;
  const result: RenderedDocument = renderDocument(template, data, { target: 'print' });
  if (!result.ok) throw new Error(result.diagnostics[0]?.message ?? 'not ok');
  await printFromPdf(result.html);
};

export const element = (
  <Designer actions={actions} onSubmit={save} onView={(payload) => void payload.data} onPrint={(payload) => void payload.template} />
);
export const bare = <Designer />;
`,
  );
  const tsc = join(root, 'node_modules/.bin/tsc');
  for (const [label, moduleKind, resolution] of [
    ['NodeNext', 'NodeNext', 'NodeNext'],
    ['Bundler', 'ESNext', 'Bundler'],
  ] as const) {
    writeFileSync(
      join(consumer, `tsconfig.${label}.json`),
      JSON.stringify({
        compilerOptions: {
          strict: true,
          noEmit: true,
          skipLibCheck: false,
          module: moduleKind,
          moduleResolution: resolution,
          target: 'ES2022',
          lib: ['ES2022', 'DOM', 'DOM.Iterable'],
          types: ['react'],
          jsx: 'react-jsx',
        },
        files: ['types.ts', 'actions.tsx'],
      }),
    );
    try {
      run(tsc, ['-p', `tsconfig.${label}.json`], consumer);
      check(`types resolve with moduleResolution ${label}`, true);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      check(`types resolve with moduleResolution ${label}`, false, message.slice(0, 400));
    }
  }

  interface BundleSpec {
    readonly name: string;
    readonly source: string;
    readonly platform: 'browser' | 'node';
    readonly external?: readonly string[];
    readonly mustContain: readonly string[];
    readonly mustNotContain: readonly string[];
  }
  const others = (keep: readonly string[]): string[] =>
    MODULE_IDS.filter((id) => !keep.includes(id));
  const specs: BundleSpec[] = [
    {
      name: 'core only (browser)',
      source: `import { CORE_MODULE_ID } from 'docstudio/core'; globalThis.x = CORE_MODULE_ID;`,
      platform: 'browser',
      mustContain: ['ds:core'],
      mustNotContain: [...others(['ds:core']), 'react', 'playwright', '@cantoo/pdf-lib', '"node:'],
    },
    {
      name: 'core with structural validation (browser, no code evaluation)',
      source: `import { validateTemplateStructure } from 'docstudio/core'; globalThis.x = validateTemplateStructure;`,
      platform: 'browser',
      mustContain: ['SCHEMA_VIOLATION'],
      mustNotContain: [
        ...others(['ds:core']),
        'new Function',
        'eval(',
        'react',
        'playwright',
        '"node:',
      ],
    },
    {
      name: 'root entry, one core symbol (browser, tree-shaken)',
      source: `import { CORE_MODULE_ID } from 'docstudio'; globalThis.x = CORE_MODULE_ID;`,
      platform: 'browser',
      mustContain: ['ds:core'],
      mustNotContain: [...others(['ds:core']), 'react', 'playwright', '@cantoo/pdf-lib', '"node:'],
    },
    {
      name: 'render (browser)',
      source: `import { RENDER_MODULE_ID, RENDER_DEPENDS_ON } from 'docstudio/render'; globalThis.x = [RENDER_MODULE_ID, RENDER_DEPENDS_ON];`,
      platform: 'browser',
      mustContain: ['ds:render', 'ds:core'],
      mustNotContain: [
        ...others(['ds:core', 'ds:render']),
        'react',
        'playwright',
        '@cantoo/pdf-lib',
        '"node:',
      ],
    },
    {
      name: 'pdf client (browser)',
      source: `import { PDF_MODULE_ID } from 'docstudio/pdf'; globalThis.x = PDF_MODULE_ID;`,
      platform: 'browser',
      mustContain: ['ds:pdf'],
      mustNotContain: [...others(['ds:pdf']), 'playwright', '@cantoo/pdf-lib', '"node:'],
    },
    {
      name: 'designer (browser)',
      source: `import { DESIGNER_MODULE_ID } from 'docstudio/designer'; globalThis.x = DESIGNER_MODULE_ID;`,
      platform: 'browser',
      mustContain: ['ds:designer'],
      mustNotContain: [...others(['ds:designer']), 'playwright', '@cantoo/pdf-lib', '"node:'],
    },
    {
      name: 'renderDocument from the root entry (browser)',
      source: `import { renderDocument } from 'docstudio'; globalThis.x = renderDocument;`,
      platform: 'browser',
      mustContain: ['INVALID_RDT', 'SCHEMA_VIOLATION'],
      mustNotContain: [
        ...others(['ds:core', 'ds:render']),
        'react',
        'playwright',
        '@cantoo/pdf-lib',
        '"node:',
      ],
    },
    {
      name: 'render alone stays free of the compile pipeline (browser, tree-shaken)',
      source: `import { render } from 'docstudio/render'; globalThis.x = render;`,
      platform: 'browser',
      mustContain: ['INVALID_RDT'],
      mustNotContain: [
        'SCHEMA_VIOLATION',
        'cfworker',
        'react',
        'playwright',
        '@cantoo/pdf-lib',
        '"node:',
      ],
    },
    {
      name: 'printHtml from the pdf entry (browser)',
      source: `import { printHtml } from 'docstudio/pdf'; globalThis.x = printHtml;`,
      platform: 'browser',
      mustContain: ['allow-same-origin allow-modals'],
      mustNotContain: [
        ...others(['ds:pdf']),
        'react',
        'playwright',
        '@cantoo/pdf-lib',
        '"node:',
        'fetch(',
      ],
    },
    {
      name: 'designer with the built-in actions (browser)',
      source: `import { Designer } from 'docstudio/designer'; globalThis.x = Designer;`,
      platform: 'browser',
      external: ['react', 'react-dom', 'react/jsx-runtime', 'react-dom/client', '@dnd-kit/core'],
      mustContain: ['Document preview', 'allow-same-origin allow-modals'],
      mustNotContain: ['playwright', '@cantoo/pdf-lib', '"node:', 'docstudio/server'],
    },
    {
      name: 'server entry in a Node bundle resolves to the real module',
      source: `import { SERVER_MODULE_ID } from 'docstudio/server'; globalThis.x = SERVER_MODULE_ID;`,
      platform: 'node',
      external: ['playwright', '@cantoo/pdf-lib'],
      mustContain: ['ds:server'],
      mustNotContain: [],
    },
  ];
  const browserServerEntry = join(consumer, 'browser-server.mjs');
  writeFileSync(
    browserServerEntry,
    `import { SERVER_MODULE_ID } from 'docstudio/server'; globalThis.x = SERVER_MODULE_ID;`,
  );
  let browserServerMessage = '';
  try {
    await build({
      entryPoints: [browserServerEntry],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'browser',
      logLevel: 'silent',
      absWorkingDir: consumer,
    });
  } catch (error) {
    browserServerMessage = error instanceof Error ? error.message : String(error);
  }
  check(
    'server entry cannot be resolved in a browser bundle',
    /Could not resolve/.test(browserServerMessage),
    browserServerMessage.split('\n')[0] ?? '',
  );

  const bundleSizes: Record<string, number> = {};
  for (const spec of specs) {
    const entry = join(consumer, 'entry.mjs');
    writeFileSync(entry, spec.source);
    const result = await build({
      entryPoints: [entry],
      bundle: true,
      write: false,
      format: 'esm',
      platform: spec.platform,
      treeShaking: true,
      external: [...(spec.external ?? [])],
      logLevel: 'silent',
      absWorkingDir: consumer,
    });
    const text = result.outputFiles.map((f) => f.text).join('\n');
    const missing = spec.mustContain.filter((s) => !text.includes(s));
    const leaked = spec.mustNotContain.filter((s) => text.includes(s));
    bundleSizes[spec.name] = Buffer.byteLength(text);
    check(
      `bundle: ${spec.name}`,
      missing.length === 0 && leaked.length === 0,
      `${String(Buffer.byteLength(text))} bytes${missing.length > 0 ? `; missing ${missing.join(',')}` : ''}${leaked.length > 0 ? `; leaked ${leaked.join(',')}` : ''}`,
    );
  }

  const budget: unknown = JSON.parse(
    readFileSync(join(root, 'scripts', 'size-budget.json'), 'utf8'),
  );
  const designerPeers = [
    'react',
    'react-dom',
    'react/jsx-runtime',
    'react-dom/client',
    '@dnd-kit/core',
  ];
  const budgetEntries: readonly (readonly [string, string, readonly string[]])[] = [
    ['coreEntry', 'docstudio/core', []],
    ['renderEntry', 'docstudio/render', []],
    ['designerEntry', 'docstudio/designer', designerPeers],
    ['pdfEntry', 'docstudio/pdf', []],
    ['rootEntry', 'docstudio', []],
  ];
  for (const [key, specifier, peers] of budgetEntries) {
    const limits = isRecord(budget) && isRecord(budget[key]) ? budget[key] : undefined;
    const maxMinified = limits?.['maxMinifiedBytes'];
    const maxGzip = limits?.['maxGzipBytes'];
    const sizeEntry = join(consumer, `size-${key}.mjs`);
    writeFileSync(sizeEntry, `export * from '${specifier}';\n`);
    const sized = await build({
      entryPoints: [sizeEntry],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'browser',
      minify: true,
      treeShaking: true,
      external: [...peers],
      logLevel: 'silent',
      absWorkingDir: consumer,
    });
    const sizedText = sized.outputFiles.map((f) => f.text).join('\n');
    const minifiedBytes = Buffer.byteLength(sizedText);
    const gzipBytes = gzipSync(sizedText).length;
    check(
      `${specifier} entry stays within the recorded size budget`,
      typeof maxMinified === 'number' &&
        typeof maxGzip === 'number' &&
        minifiedBytes <= maxMinified &&
        gzipBytes <= maxGzip,
      `${String(minifiedBytes)} bytes minified of ${String(maxMinified)}, ${String(gzipBytes)} bytes gzip of ${String(maxGzip)}`,
    );
  }

  const reportDir = join(
    process.env['DOCSTUDIO_ARTIFACTS_DIR'] ?? join(tmpdir(), 'docstudio-validation-artifacts'),
    'packaging',
  );
  mkdirSync(reportDir, { recursive: true });
  writeFileSync(
    join(reportDir, 'package-check.json'),
    JSON.stringify(
      {
        tarballBytes: size,
        unpackedBytes: unpacked,
        fileCount: filePaths.length,
        files: filePaths,
        bundleBytes: bundleSizes,
        results,
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    `\ntarball ${String(size)} bytes, unpacked ${String(unpacked)} bytes, ${String(filePaths.length)} files`,
  );
}

try {
  await main();
} catch (error) {
  check(
    'package check ran to completion',
    false,
    error instanceof Error ? error.message : String(error),
  );
} finally {
  rmSync(work, { recursive: true, force: true });
}

const failed = results.filter((r) => !r.ok);
console.log(
  `\npackage check: ${String(results.length - failed.length)}/${String(results.length)} passed`,
);
process.exit(failed.length > 0 ? 1 : 0);
