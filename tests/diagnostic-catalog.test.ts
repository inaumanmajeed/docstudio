import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  checkBindings,
  checkJsonData,
  compile,
  createEvaluator,
  createFormatterRegistry,
  createMigrationRegistry,
  createRegistry,
  DIAGNOSTIC_CODES,
  expandComponents,
  inferDataSchema,
  isValidTemplate,
  migrate,
  normalizeLimits,
  parseExpression,
  registerComponent,
  registerFormatter,
  resolveConfig,
  rootScope,
  validateTemplate,
  validateTemplateStructure,
  type ApplicationConfig,
  type ComponentStore,
  type Diagnostic,
  type DiagnosticCode,
  type Template,
} from '../src/core/index.js';
import { createPdfClient, validatePdfRequest } from '../src/pdf/index.js';
import { FakeBrowser } from '../src/server/fake-browser.fixture.js';
import { createPdfService } from '../src/server/index.js';
import { createFontRegistry, createIconRegistry, render } from '../src/render/index.js';

const text = (id: string, ...content: unknown[]): Record<string, unknown> => ({
  id,
  type: 'text',
  content,
});
const template = (
  body: unknown[],
  extra: Record<string, unknown> = {},
): Record<string, unknown> => ({
  schemaVersion: '1.0.0',
  body,
  ...extra,
});
const path = (p: string): unknown => ({ path: p });
const limits = (overrides: Record<string, number>) => normalizeLimits(overrides).limits;

function typed(input: unknown): Template {
  if (!isValidTemplate(input)) throw new Error('invalid template');
  return input;
}

function evaluation(
  expression: unknown,
  formatters?: Map<string, (v: never, o: never) => string | undefined>,
): Diagnostic[] {
  const parsed = parseExpression(expression);
  if (parsed.expression === undefined) return [...parsed.diagnostics];
  const evaluator =
    formatters === undefined
      ? createEvaluator()
      : createEvaluator({ formatters: createFormatterRegistry({ locale: 'en' }) });
  return [...evaluator.evaluate(parsed.expression, rootScope({})).diagnostics];
}

function configured(
  config: ApplicationConfig,
  body: unknown[] = [text('t', 'x')],
  extra: Record<string, unknown> = {},
): Diagnostic[] {
  const result = compile({ template: template(body, extra), data: {}, config });
  return [...result.diagnostics];
}

function store(entries: Record<string, unknown>): ComponentStore {
  return {
    get: (name, version) =>
      Object.hasOwn(entries, `${name}@${version}`)
        ? { template: entries[`${name}@${version}`] }
        : undefined,
  };
}

function hostWith(body: unknown[], refs: string[]): Template {
  return typed(
    template(body, { imports: refs.map((ref) => ({ alias: ref.split('@')[0] ?? 'x', ref })) }),
  );
}

const throwingValidator = {
  check(): never {
    throw new Error('boom');
  },
};

function minimalRdt(): unknown {
  const parsed: unknown = JSON.parse(
    '{"rdtVersion":"1","page":{"width":210,"height":297,"margins":[1,1,1,1]},"body":[]}',
  );
  return parsed;
}

async function serviceFailure(
  browserOptions: ConstructorParameters<typeof FakeBrowser>[0],
  limits: NonNullable<Parameters<typeof createPdfService>[0]['limits']>,
): Promise<readonly Diagnostic[]> {
  const service = createPdfService({
    launchBrowser: () => Promise.resolve(new FakeBrowser(browserOptions)),
    limits,
  });
  const result = await service.render({ rdt: minimalRdt() });
  await service.close();
  return result.ok ? [] : result.diagnostics;
}

function clientDiagnostics(
  fetch: NonNullable<Parameters<typeof createPdfClient>[0]['fetch']>,
): Promise<readonly Diagnostic[]> {
  return createPdfClient({ endpoint: 'x', fetch })
    .render({ rdt: minimalRdt() })
    .then((result) => (result.ok ? [] : result.diagnostics));
}

const SCENARIOS: Record<
  DiagnosticCode,
  () => readonly Diagnostic[] | Promise<readonly Diagnostic[]>
> = {
  LIMIT_EXCEEDED: () => checkJsonData('abcdef', limits({ maxStringLength: 5 })),
  INVALID_JSON_VALUE: () => checkJsonData({ f: () => 1 }),
  INVALID_LIMIT: () => normalizeLimits({ maxJsonDepth: 'x' }).diagnostics,
  DIAGNOSTICS_TRUNCATED: () =>
    validateTemplate(template(Array.from({ length: 20 }, () => text('same'))), {
      limits: limits({ maxDiagnostics: 3 }),
    }).diagnostics,
  SCHEMA_VIOLATION: () => validateTemplate(template([{ id: 'a', type: 'bogus' }])).diagnostics,
  VALIDATOR_FAILURE: () =>
    validateTemplateStructure(template([]), { validator: throwingValidator }).diagnostics,
  INVALID_EXPRESSION: () => parseExpression({ bad: 1 }).diagnostics,
  UNKNOWN_FUNCTION: () => parseExpression({ fn: 'nope', args: [] }).diagnostics,
  ARITY: () => parseExpression({ fn: 'sub', args: [1] }).diagnostics,
  TYPE_ERROR: () => evaluation({ fn: 'gt', args: [1, 'a'] }),
  DIVISION_BY_ZERO: () => evaluation({ fn: 'div', args: [1, 0] }),
  NON_FINITE: () => evaluation({ fn: 'mul', args: [1e308, 1e308] }),
  UNSAFE_PATH: () => parseExpression({ path: '__proto__.x' }).diagnostics,
  INVALID_PATH: () => parseExpression({ path: 'a..b' }).diagnostics,
  UNKNOWN_FORMATTER: () => evaluation({ fn: 'format', args: ['nope', 1] }),
  FORMATTER_FAILURE: () => {
    const registry = createFormatterRegistry({ locale: 'en' });
    registerFormatter(registry, 'boom', () => {
      throw new Error('x');
    });
    const parsed = parseExpression({ fn: 'format', args: ['boom', 1] });
    return parsed.expression === undefined
      ? []
      : createEvaluator({ formatters: registry }).evaluate(parsed.expression, rootScope({}))
          .diagnostics;
  },
  LOCKED_PROPERTY: () =>
    configured({ locks: ['page.size'] }, [text('t', 'x')], { config: { page: { size: 'A3' } } }),
  UNKNOWN_THEME: () => configured({ theme: 'nope' }),
  UNKNOWN_TOKEN: () =>
    configured({}, [{ ...text('t', 'x'), style: { color: { token: 'missing' } } }]),
  INVALID_STYLE_VALUE: () =>
    configured({ tokens: { c: 'javascript:alert(1)' } }, [
      { ...text('t', 'x'), style: { color: { token: 'c' } } },
    ]),
  UNKNOWN_STYLE: () => configured({}, [{ ...text('t', 'x'), styleRef: 'nope' }]),
  INVALID_LOCK: () => resolveConfig({ application: { locks: ['not a pattern!'] } }).diagnostics,
  MISSING_DATA: () => configured({ missingData: 'warn' }, [text('t', path('nothing'))]),
  WRONG_TYPE: () =>
    compile({
      template: template([text('t', path('obj'))]),
      data: { obj: { a: 1 } },
      config: { missingData: 'blank' },
    }).diagnostics,
  INVALID_REGISTRATION: () =>
    registerComponent(createRegistry(), { type: '__proto__', category: 'leaf', childSlots: [] })
      .diagnostics,
  DUPLICATE_REGISTRATION: () => {
    const registry = createRegistry();
    registerComponent(registry, { type: 'badge', category: 'leaf', childSlots: [] });
    return registerComponent(registry, { type: 'badge', category: 'leaf', childSlots: [] })
      .diagnostics;
  },
  DUPLICATE_ID: () => validateTemplate(template([text('a'), text('a')])).diagnostics,
  UNKNOWN_COMPONENT: () =>
    validateTemplate(template([{ id: 'c', type: 'component', ref: 'x@1.0.0' }])).diagnostics,
  UNUSED_IMPORT: () =>
    validateTemplate(template([text('a')], { imports: [{ alias: 'x', ref: 'x@1.0.0' }] }))
      .diagnostics,
  SCOPE_VIOLATION: () => validateTemplate(template([text('a', path('$index'))])).diagnostics,
  FRAME_OUTSIDE_FIXED: () =>
    validateTemplate(template([{ ...text('a', 'x'), frame: { x: 0, y: 0 } }])).diagnostics,
  FRAME_MISSING: () =>
    validateTemplate(
      template([{ id: 'f', type: 'fixed', size: { w: 10, h: 10 }, children: [text('a', 'x')] }]),
    ).diagnostics,
  INVALID_TABLE: () =>
    validateTemplate(
      template([
        {
          id: 't',
          type: 'table',
          source: path('r'),
          columns: [
            { id: 'a', header: 'A' },
            { id: 'a', header: 'B' },
          ],
        },
      ]),
    ).diagnostics,
  INVALID_VERSION: () => migrate({ schemaVersion: 'x', body: [] }).diagnostics,
  UNSUPPORTED_VERSION: () => migrate({ schemaVersion: '9.0.0', body: [] }).diagnostics,
  NEWER_VERSION: () => migrate({ schemaVersion: '1.9.0', body: [] }).diagnostics,
  MIGRATION_GAP: () => migrate({ schemaVersion: '0.1.0', body: [] }).diagnostics,
  MIGRATION_FAILED: () =>
    migrate(
      { schemaVersion: '0.9.0', body: [] },
      {
        registry: createMigrationRegistry([
          {
            from: '0.9.0',
            to: '1.0.0',
            apply: () => {
              throw new Error('x');
            },
          },
        ]),
      },
    ).diagnostics,
  COMPONENT_NOT_FOUND: () =>
    expandComponents(
      hostWith([{ id: 'c', type: 'component', ref: 'gone@1.0.0' }], ['gone@1.0.0']),
      { store: store({}) },
    ).diagnostics,
  COMPONENT_INVALID: () =>
    expandComponents(hostWith([{ id: 'c', type: 'component', ref: 'bad@1.0.0' }], ['bad@1.0.0']), {
      store: store({ 'bad@1.0.0': { schemaVersion: '1.0.0', body: [{ id: 'x', type: 'bogus' }] } }),
    }).diagnostics,
  UNPINNED_COMPONENT: () =>
    expandComponents(hostWith([{ id: 'c', type: 'component', ref: 'card' }], ['card']), {
      store: store({}),
    }).diagnostics,
  COMPOSITE_CYCLE: () => {
    const self = template([{ id: 'z', type: 'component', ref: 'self@1.0.0' }], {
      imports: [{ alias: 's', ref: 'self@1.0.0' }],
    });
    return expandComponents(
      hostWith([{ id: 't', type: 'component', ref: 'self@1.0.0' }], ['self@1.0.0']),
      { store: store({ 'self@1.0.0': self }) },
    ).diagnostics;
  },
  UNKNOWN_SLOT: () => {
    const card = template([text('c', 'x')]);
    return expandComponents(
      hostWith(
        [{ id: 'c', type: 'component', ref: 'card@1.0.0', slots: { nope: [text('s', 'y')] } }],
        ['card@1.0.0'],
      ),
      { store: store({ 'card@1.0.0': card }) },
    ).diagnostics;
  },
  UNSAFE_STYLE_VALUE: () =>
    render(
      JSON.parse(
        '{"rdtVersion":"1","page":{"width":210,"height":297,"margins":[1,1,1,1]},"body":[{"kind":"text","id":"a","style":{"color":"red;x"},"runs":[]}]}',
      ),
      { target: 'screen' },
    ).diagnostics,
  ASSET_NOT_FOUND: () =>
    render(
      JSON.parse(
        '{"rdtVersion":"1","page":{"width":210,"height":297,"margins":[1,1,1,1]},"body":[{"kind":"image","id":"i","style":{},"src":"asset:x"}]}',
      ),
      { target: 'screen' },
    ).diagnostics,
  ASSET_REJECTED: () =>
    render(
      JSON.parse(
        '{"rdtVersion":"1","page":{"width":210,"height":297,"margins":[1,1,1,1]},"body":[{"kind":"image","id":"i","style":{},"src":"javascript:x"}]}',
      ),
      { target: 'screen', assets: { resolve: () => undefined } },
    ).diagnostics,
  FONT_REJECTED: () => {
    const diagnostic = createFontRegistry().register({
      family: 'a;b',
      format: 'woff2',
      data: new Uint8Array([1]),
    });
    return diagnostic === undefined ? [] : [diagnostic];
  },
  ICON_NOT_FOUND: () =>
    render(
      JSON.parse(
        '{"rdtVersion":"1","page":{"width":210,"height":297,"margins":[1,1,1,1]},"body":[{"kind":"icon","id":"i","style":{},"name":"missing","size":5,"strokeWidth":2,"mirror":"auto"}]}',
      ),
      { target: 'screen', icons: createIconRegistry() },
    ).diagnostics,
  ICON_REJECTED: () => {
    const diagnostic = createIconRegistry().register('a;b', { elements: [] });
    return diagnostic === undefined ? [] : [diagnostic];
  },
  INVALID_PDF_REQUEST: () => validatePdfRequest({}).diagnostics,
  PDF_TRANSPORT_FAILED: () => clientDiagnostics(() => Promise.reject(new Error('down'))),
  PDF_SERVER_ERROR: () =>
    clientDiagnostics(() =>
      Promise.resolve({
        ok: false,
        status: 500,
        headers: { get: () => null },
        arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
        text: () => Promise.resolve(''),
      }),
    ),
  PDF_QUEUE_FULL: async () => {
    const browser = new FakeBrowser({ gate: true });
    const service = createPdfService({
      launchBrowser: () => Promise.resolve(browser),
      limits: { concurrency: 1, queueSize: 0 },
    });
    const first = service.render({ rdt: minimalRdt() });
    await new Promise((resolve) => setTimeout(resolve, 20));
    const second = await service.render({ rdt: minimalRdt() });
    browser.release();
    await first;
    await service.close();
    return second.ok ? [] : second.diagnostics;
  },
  PDF_TIMEOUT: () => serviceFailure({ hang: true }, { jobTimeoutMs: 30 }),
  PDF_RENDER_FAILED: () => serviceFailure({ failPdf: true }, {}),
  PDF_TOO_LARGE: () => serviceFailure({}, { maxPdfBytes: 5 }),
  PDF_UNAVAILABLE: async () => {
    const service = createPdfService({ launchBrowser: () => Promise.resolve(new FakeBrowser()) });
    await service.close();
    const result = await service.render({ rdt: minimalRdt() });
    return result.ok ? [] : result.diagnostics;
  },
  REGION_OVERFLOW: async () => {
    const service = createPdfService({
      launchBrowser: () => Promise.resolve(new FakeBrowser({ regionHeightsPx: [400, null] })),
    });
    const text = [{ kind: 'text', id: 'h', style: {}, runs: [{ text: 'Header', bound: false }] }];
    const rdt: unknown = JSON.parse(
      JSON.stringify({
        rdtVersion: '1',
        page: { width: 210, height: 297, margins: [10, 10, 10, 10] },
        header: { height: 12, children: text },
        body: [],
      }),
    );
    const result = await service.render({ rdt });
    await service.close();
    return result.ok ? result.diagnostics : [];
  },
  PDF_FURNITURE_MISMATCH: async () => {
    const service = createPdfService({
      launchBrowser: () =>
        Promise.resolve(new FakeBrowser({ fakePdfPages: 2, fakeFurniturePdfPages: 3 })),
    });
    const text = [{ kind: 'text', id: 'b', style: {}, runs: [{ text: 'Body', bound: false }] }];
    const rdt: unknown = JSON.parse(
      JSON.stringify({
        rdtVersion: '1',
        page: { width: 210, height: 297, margins: [10, 10, 10, 10] },
        regions: [{ id: 'r', slot: 'header', show: 'first', height: 10, gap: 0, children: text }],
        body: [],
      }),
    );
    const result = await service.render({ rdt });
    await service.close();
    return result.ok ? [] : result.diagnostics;
  },
  PDF_FURNITURE_UNAVAILABLE: async () => {
    vi.resetModules();
    vi.doMock('@cantoo/pdf-lib', () => {
      throw new Error('optional peer not installed');
    });
    try {
      const { createPdfService: freshCreatePdfService } = await import('../src/server/service.js');
      const { FakeBrowser: FreshFakeBrowser } =
        await import('../src/server/fake-browser.fixture.js');
      const service = freshCreatePdfService({
        launchBrowser: () => Promise.resolve(new FreshFakeBrowser()),
      });
      const text = [{ kind: 'text', id: 'b', style: {}, runs: [{ text: 'Body', bound: false }] }];
      const rdt: unknown = JSON.parse(
        JSON.stringify({
          rdtVersion: '1',
          page: { width: 210, height: 297, margins: [10, 10, 10, 10] },
          regions: [{ id: 'r', slot: 'header', show: 'first', height: 10, gap: 0, children: text }],
          body: [],
        }),
      );
      const result = await service.render({ rdt });
      await service.close();
      return result.ok ? [] : result.diagnostics;
    } finally {
      vi.doUnmock('@cantoo/pdf-lib');
      vi.resetModules();
    }
  },
  INVALID_RDT: () => render({}, { target: 'screen' }).diagnostics,
  PAGE_RULE_UNSUPPORTED: () => {
    const result = compile({
      template: template([], {
        page: {
          regions: [
            {
              id: 'r1',
              slot: 'footer',
              show: 'odd',
              height: 10,
              gap: 0,
              children: [text('r1t', 'x')],
            },
          ],
        },
      }),
      data: {},
    });
    if (result.tree === undefined) throw new Error('compile failed');
    return [...render(result.tree, { target: 'print' }).diagnostics];
  },
  REGION_TOO_TALL: () => {
    const result = compile({
      template: template([], {
        page: {
          header: { height: 150, children: [text('h', 'x')] },
          footer: { height: 150, children: [text('f', 'x')] },
          regions: [
            {
              id: 'r1',
              slot: 'header',
              show: 'first',
              height: 10,
              gap: 0,
              children: [text('r1t', 'x')],
            },
          ],
        },
      }),
      data: {},
    });
    if (result.tree === undefined) throw new Error('compile failed');
    return [...render(result.tree, { target: 'pdf' }).diagnostics];
  },
  UNKNOWN_BINDING: () =>
    checkBindings(typed(template([text('a', path('nme'))])), inferDataSchema({ name: 'x' })),
  BINDING_TYPE: () =>
    checkBindings(typed(template([text('a', path('obj'))])), inferDataSchema({ obj: { a: 1 } })),
};

describe('diagnostic catalog', () => {
  it('has a scenario for every code and none for unknown codes', () => {
    expect(Object.keys(SCENARIOS).sort()).toEqual([...DIAGNOSTIC_CODES].sort());
  });
  for (const code of DIAGNOSTIC_CODES) {
    it(`produces ${code} from a real scenario with a well-formed pointer`, async () => {
      const diagnostics = await SCENARIOS[code]();
      const found = diagnostics.filter((d) => d.code === code);
      expect(found.length, `no ${code} in ${JSON.stringify(diagnostics)}`).toBeGreaterThan(0);
      for (const diagnostic of found) {
        expect(['error', 'warning', 'info']).toContain(diagnostic.severity);
        expect(diagnostic.message.length).toBeGreaterThan(0);
        expect(diagnostic.path === '' || diagnostic.path.startsWith('/')).toBe(true);
      }
    });
  }
  it('is documented: every code appears in the reference with its severity', () => {
    const doc = readFileSync(
      join(import.meta.dirname, '..', 'docs', 'reference', 'diagnostics.md'),
      'utf8',
    );
    for (const code of DIAGNOSTIC_CODES) {
      expect(doc, `${code} missing from docs/reference/diagnostics.md`).toMatch(
        new RegExp(`\\|\\s*\`${code}\`\\s*\\|`),
      );
    }
    const listed = [...doc.matchAll(/^\|\s*`([A-Z_]+)`\s*\|/gm)].map((m) => m[1]);
    expect(listed.sort()).toEqual([...DIAGNOSTIC_CODES].sort());
  });
});
