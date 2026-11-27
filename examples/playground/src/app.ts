import {
  createBinder,
  createEvaluator,
  createStyleResolver,
  hashValue,
  parseExpression,
  resolveConfig,
  rootScope,
  validateApplicationConfig,
  validateTemplateStructure,
  type Diagnostic,
  type JsonValue,
  type MissingPolicy,
  isApplicationConfig,
  isJsonValue,
  isValidTemplate,
} from '../../../src/core/index.js';

function field(id: string): HTMLTextAreaElement {
  const element = document.getElementById(id);
  if (!(element instanceof HTMLTextAreaElement)) throw new Error(`missing textarea ${id}`);
  return element;
}

function output(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`missing element ${id}`);
  return element;
}

function parseJson(text: string): { ok: true; value: unknown } | { ok: false; message: string } {
  try {
    const value: unknown = JSON.parse(text);
    return { ok: true, value };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'invalid JSON' };
  }
}

function describe(diagnostics: readonly Diagnostic[]): string {
  if (diagnostics.length === 0) return 'no diagnostics';
  return diagnostics
    .map(
      (d) =>
        `${d.severity.toUpperCase().padEnd(7)} ${d.code}  ${d.path === '' ? '(root)' : d.path}\n        ${d.message}`,
    )
    .join('\n');
}

function show(id: string, text: string, state: 'ok' | 'warn' | 'bad' = 'ok'): boolean {
  const element = output(id);
  element.textContent = text;
  element.dataset['state'] = state;
  return state !== 'bad';
}

const SAMPLE_TEMPLATE = {
  schemaVersion: '1.0.0',
  name: 'Invoice',
  config: { page: { size: 'A4', direction: 'ltr' }, tokens: { brand: '#1d4ed8' } },
  body: [
    {
      id: 'title',
      type: 'text',
      content: ['Invoice ', { path: 'invoice.number' }],
      style: { fontSize: 18, color: { token: 'brand' } },
    },
    {
      id: 'items',
      type: 'table',
      source: { path: 'items' },
      repeatHeader: true,
      columns: [
        { id: 'name', header: 'Item', cell: { path: 'name' } },
        {
          id: 'total',
          header: 'Total',
          align: 'end',
          cell: {
            fn: 'round',
            args: [{ fn: 'mul', args: [{ path: 'quantity' }, { path: 'price' }] }, 2],
          },
        },
      ],
      footer: [
        {
          cells: [
            { text: 'Total' },
            {
              expr: {
                fn: 'sum',
                args: [{ path: '$rows' }],
                of: { fn: 'mul', args: [{ path: 'quantity' }, { path: 'price' }] },
              },
            },
          ],
        },
      ],
    },
    { id: 'logo', type: 'image', src: 'asset:logos/main.png' },
  ],
};

const SAMPLE_EXPRESSION = {
  fn: 'round',
  args: [
    {
      fn: 'sum',
      args: [{ path: 'items' }],
      of: { fn: 'mul', args: [{ path: 'quantity' }, { fn: 'number', args: [{ path: 'price' }] }] },
    },
    2,
  ],
};
const SAMPLE_DATA = {
  items: [
    { quantity: 2, price: '100' },
    { quantity: 3, price: '100.333' },
    { quantity: 1, price: '49.99' },
  ],
};

const SAMPLE_APPLICATION = {
  tokens: { brand: '#0f766e', surface: '#ffffff' },
  style: { fontFamily: 'Noto Sans', fontSize: 11 },
  styles: { heading: { fontSize: 20, fontWeight: 'bold', color: { token: 'brand' } } },
  locks: ['page.size', 'tokens.brand', 'style.fontFamily'],
};
const SAMPLE_TEMPLATE_CONFIG = {
  config: { page: { size: 'A3', margins: 10 }, tokens: { brand: '#ff0000', accent: '#222222' } },
  styles: { note: { fontStyle: 'italic', color: { token: 'accent' } } },
};
const SAMPLE_NODE = {
  styleRef: 'heading',
  style: { fontFamily: 'Courier', color: { token: 'accent' } },
  styleWhen: [{ when: true, style: { fontSize: 30 } }],
};

function pretty(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

function runTemplate(): boolean {
  const parsed = parseJson(field('template').value);
  if (!parsed.ok) return show('template-out', `JSON error: ${parsed.message}`, 'bad');
  const started = performance.now();
  const result = validateTemplateStructure(parsed.value);
  const ms = performance.now() - started;
  const hash = hashValue(parsed.value);
  return show(
    'template-out',
    `${result.valid ? 'VALID' : 'INVALID'} template  (${ms.toFixed(1)} ms)\nhash: ${hash.ok ? hash.hash : 'n/a'}\n\n${describe(result.diagnostics)}`,
    result.valid ? 'ok' : 'bad',
  );
}

function runExpression(): boolean {
  const expression = parseJson(field('expression').value);
  const data = parseJson(field('data').value);
  if (!expression.ok)
    return show('expression-out', `Expression JSON error: ${expression.message}`, 'bad');
  if (!data.ok) return show('expression-out', `Data JSON error: ${data.message}`, 'bad');
  const parsed = parseExpression(expression.value);
  if (parsed.expression === undefined)
    return show('expression-out', `PARSE FAILED\n${describe(parsed.diagnostics)}`, 'bad');
  if (!isJsonValue(data.value)) return show('expression-out', 'Data must be JSON', 'bad');
  const input: JsonValue = data.value;
  const result = createEvaluator().evaluate(parsed.expression, rootScope(input));
  return show(
    'expression-out',
    `value: ${result.value === undefined ? 'undefined' : JSON.stringify(result.value)}\n\n${describe(result.diagnostics)}`,
    result.diagnostics.length === 0 ? 'ok' : 'warn',
  );
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? { ...value } : {};
}

function runConfig(): boolean {
  const application = parseJson(field('application').value);
  const template = parseJson(field('template-config').value);
  const node = parseJson(field('node').value);
  if (!application.ok)
    return show('config-out', `Application JSON error: ${application.message}`, 'bad');
  if (!template.ok) return show('config-out', `Template JSON error: ${template.message}`, 'bad');
  if (!node.ok) return show('config-out', `Node JSON error: ${node.message}`, 'bad');
  const applicationCheck = validateApplicationConfig(application.value);
  if (!isApplicationConfig(application.value)) {
    return show(
      'config-out',
      `APPLICATION CONFIG INVALID\n${describe(applicationCheck.diagnostics)}`,
      'bad',
    );
  }
  const wrapper = {
    schemaVersion: '1.0.0',
    ...asRecord(template.value),
    body: [{ id: 'node', type: 'divider', ...asRecord(node.value) }],
  };
  const wrapperCheck = validateTemplateStructure(wrapper);
  if (!isValidTemplate(wrapper)) {
    return show(
      'config-out',
      `TEMPLATE LAYER OR NODE INVALID\n${describe(wrapperCheck.diagnostics)}`,
      'bad',
    );
  }
  const resolution = resolveConfig({
    application: application.value,
    template: { config: wrapper.config, styles: wrapper.styles },
  });
  const first = wrapper.body[0];
  const styled = createStyleResolver(resolution.scope).resolve(
    { style: first?.style, styleRef: first?.styleRef, styleWhen: first?.styleWhen },
    '/body/0',
    (condition) => condition === true,
  );
  return show(
    'config-out',
    `HASH ${resolution.hash ?? 'n/a'}\n\nCONFIG DIAGNOSTICS\n${describe(resolution.diagnostics)}\n\nEFFECTIVE CONFIG\n${pretty(resolution.config)}\n\nNODE STYLE DIAGNOSTICS\n${describe(styled.diagnostics)}\n\nRESOLVED NODE STYLE\n${pretty(styled.style)}`,
    resolution.diagnostics.length + styled.diagnostics.length === 0 ? 'ok' : 'warn',
  );
}

const SAMPLE_SEGMENTS = [
  'Dear ',
  { path: 'customer.name', fallback: 'customer' },
  ', your balance is ',
  { path: 'account.balance' },
  ' (note: ',
  { path: 'account.note' },
  ', phone: ',
  { path: 'customer.phone' },
  ', tags: ',
  { path: 'customer.tags' },
  ')',
];
const SAMPLE_BIND_DATA = {
  customer: { phone: null, tags: ['a', 'b'] },
  account: { balance: 120.5, note: '' },
};

function selectedPolicy(): MissingPolicy {
  const element = document.getElementById('policy');
  const value = element instanceof HTMLSelectElement ? element.value : 'placeholder';
  return value === 'blank' || value === 'warn' || value === 'error' ? value : 'placeholder';
}

function runBinding(): boolean {
  const segments = parseJson(field('segments').value);
  const data = parseJson(field('bind-data').value);
  if (!segments.ok) return show('bind-out', `Segments JSON error: ${segments.message}`, 'bad');
  if (!data.ok) return show('bind-out', `Data JSON error: ${data.message}`, 'bad');
  if (!Array.isArray(segments.value))
    return show('bind-out', 'Segments must be a JSON array', 'bad');
  if (!isJsonValue(data.value)) return show('bind-out', 'Data must be JSON', 'bad');
  const compiled = [];
  for (const [index, segment] of segments.value.entries()) {
    const parsed = parseExpression(segment, { basePath: `/content/${String(index)}` });
    if (parsed.expression === undefined)
      return show('bind-out', `PARSE FAILED\n${describe(parsed.diagnostics)}`, 'bad');
    compiled.push(parsed.expression);
  }
  const binder = createBinder({ policy: selectedPolicy(), trace: true });
  const result = binder.bindSegments(compiled, rootScope(data.value));
  const report = binder.report();
  const trace = report.trace
    .map(
      (t) =>
        `${t.pointer.padEnd(14)} ${t.label.padEnd(18)} ${t.state.padEnd(9)} ${t.outcome.padEnd(11)}${t.usedFallback ? ' (fallback used)' : ''}`,
    )
    .join('\n');
  const failed = result.failed ? 'FAILED' : 'ok';
  return show(
    'bind-out',
    `TEXT (${failed})\n${result.text}\n\nDIAGNOSTICS\n${describe(report.diagnostics)}\n\nTRACE\n${trace}`,
    result.failed ? 'bad' : report.diagnostics.length > 0 ? 'warn' : 'ok',
  );
}

function wire(inputs: readonly string[], run: () => boolean): void {
  for (const id of inputs) field(id).addEventListener('input', run);
  run();
}

field('template').value = pretty(SAMPLE_TEMPLATE);
field('expression').value = pretty(SAMPLE_EXPRESSION);
field('data').value = pretty(SAMPLE_DATA);
field('application').value = pretty(SAMPLE_APPLICATION);
field('template-config').value = pretty(SAMPLE_TEMPLATE_CONFIG);
field('node').value = pretty(SAMPLE_NODE);
field('segments').value = pretty(SAMPLE_SEGMENTS);
field('bind-data').value = pretty(SAMPLE_BIND_DATA);
document.getElementById('policy')?.addEventListener('change', runBinding);
wire(['segments', 'bind-data'], runBinding);
wire(['template'], runTemplate);
wire(['expression', 'data'], runExpression);
wire(['application', 'template-config', 'node'], runConfig);
