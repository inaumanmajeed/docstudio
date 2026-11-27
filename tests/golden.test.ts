import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { canonicalize, compile, type CompileResult, type RdtTable } from '../src/core/index.js';

const DIRECTORY = join(import.meta.dirname, 'golden');
const UPDATE = process.env['UPDATE_GOLDEN'] === '1';

function load(name: string): unknown {
  const parsed: unknown = JSON.parse(readFileSync(join(DIRECTORY, `${name}.json`), 'utf8'));
  return parsed;
}

function snapshotOf(result: CompileResult): unknown {
  const text = JSON.stringify({
    tree: result.tree,
    meta: result.meta,
    diagnostics: result.diagnostics,
  });
  const copy: unknown = JSON.parse(text);
  return copy;
}

function matchGolden(name: string, actual: unknown): void {
  const file = join(DIRECTORY, `${name}.golden.json`);
  if (UPDATE) writeFileSync(file, `${JSON.stringify(actual, null, 2)}\n`);
  expect(existsSync(file), `missing golden file ${name}.golden.json`).toBe(true);
  expect(actual).toEqual(load(`${name}.golden`));
}

function compileCase(name: string): CompileResult {
  const config = existsSync(join(DIRECTORY, `${name}.config.json`))
    ? load(`${name}.config`)
    : undefined;
  return compile({
    template: load(`${name}.template`),
    data: load(`${name}.data`),
    ...(isConfig(config) ? { config } : {}),
  });
}

function isConfig(value: unknown): value is { missingData: 'blank' } {
  return typeof value === 'object' && value !== null;
}

function tableOf(result: CompileResult, id: string): RdtTable {
  const found = result.tree?.body.find((node) => node.id === id);
  if (found?.kind !== 'table') throw new Error(`no table ${id}`);
  return found;
}

const CASES = ['invoice', 'flow-report', 'certificate', 'rtl-statement'] as const;

describe('reference documents match their reviewed golden snapshots', () => {
  for (const name of CASES) {
    it(name, () => {
      const result = compileCase(name);
      expect(result.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      expect(result.ok).toBe(true);
      matchGolden(name, snapshotOf(result));
    });
    it(`${name} is byte-identical across 100 compiles`, () => {
      const outputs = new Set<string>();
      for (let i = 0; i < 100; i += 1)
        outputs.add(JSON.stringify(canonicalize(compileCase(name).tree)));
      expect(outputs.size).toBe(1);
    });
  }
});

describe('invoice (G6 fixture)', () => {
  const result = compileCase('invoice');
  it('reproduces the expected line totals, subtotal, tax and total', () => {
    const table = tableOf(result, 'lines');
    expect(table.rows.map((row) => row.cells.map((cell) => cell.text))).toEqual([
      ['Product A', '2', '100.00', '200.00'],
      ['Product B', '3', '100.33', '301.00'],
      ['Service C', '1', '49.99', '49.99'],
      ['Missing price', '4', '0.00', '0.00'],
    ]);
    expect(table.footer.map((row) => row.cells.map((cell) => cell.text))).toEqual([
      ['Subtotal', '$550.99'],
      ['Tax', '$55.10'],
      ['Discount', '$5.00'],
      ['Total', '$601.09'],
    ]);
  });
  it('shows the empty-notes and no-allergies behaviour and hides the overdue line', () => {
    const ids = result.tree?.body.map((node) => node.id) ?? [];
    expect(ids).toEqual(['title', 'parties', 'lines', 'none']);
    expect(result.tree?.header?.children).toHaveLength(1);
    expect(result.tree?.footer?.children[0]?.kind).toBe('pageNumber');
  });
});

describe('flow report', () => {
  it('renders the 40 row report with a footer total, a conditional section and styled flags', () => {
    const result = compileCase('flow-report');
    const table = tableOf(result, 'items');
    expect(table.rows).toHaveLength(40);
    expect(table.rows[1]?.cells[5]).toEqual({ text: 'ok', bound: true });
    expect(table.rows[0]?.cells[5]).toEqual({ text: '-', bound: true });
    const section = result.tree?.body.find((node) => node.id === 'flagged');
    expect(section?.kind === 'section' ? section.children.map((c) => c.id) : []).toEqual([
      'fh',
      'flag#0',
      'flag#1',
    ]);
    const flags = section?.kind === 'section' ? section.children : [];
    expect(flags[1]?.style.color).toBe('#b00020');
    expect(flags[2]?.style.color).not.toBe('#b00020');
  });
  it('compiles a 500 row report with the expected structure and a stable tree hash', () => {
    const data = {
      title: 'Q4',
      rows: Array.from({ length: 500 }, (_, i) => ({
        id: `R${String(i).padStart(3, '0')}`,
        name: `Item ${String(i)}`,
        quantity: (i % 9) + 1,
        price: ((i * 37) % 500) + 0.25,
        ...(i % 4 === 0 ? {} : { note: 'ok' }),
      })),
      flags: [],
    };
    const result = compile({ template: load('flow-report.template'), data });
    const table = tableOf(result, 'items');
    expect(result.ok).toBe(true);
    expect(table.rows).toHaveLength(500);
    expect(result.meta?.stats).toMatchObject({ tableRows: 500, cells: 3000 });
    expect(result.tree?.body.map((node) => node.id)).toEqual(['h1', 'summary', 'items']);
    const expectedTotal = data.rows.reduce((sum, row) => sum + row.quantity * row.price, 0);
    const footerText = table.footer[0]?.cells[1]?.text ?? '';
    expect(Number(footerText.replaceAll(',', ''))).toBeCloseTo(expectedTotal, 1);
    matchGolden('flow-report-500', {
      stats: result.meta?.stats,
      treeHash: result.meta?.treeHash,
      templateHash: result.meta?.templateHash,
      firstRow: table.rows[0],
      lastRow: table.rows[499],
      footer: table.footer,
    });
  });
});

describe('fixed certificate', () => {
  it('keeps frames on the direct children of the fixed region', () => {
    const result = compileCase('certificate');
    expect(result.tree?.page).toMatchObject({ mode: 'fixed', width: 297, height: 210 });
    const sheet = result.tree?.body[0];
    expect(sheet?.kind).toBe('fixed');
    const children = sheet?.kind === 'fixed' ? sheet.children : [];
    expect(children.map((c) => c.id)).toEqual(['border', 'title', 'who', 'what', 'qr', 'code']);
    for (const child of children) expect(child.frame).toBeDefined();
    expect(children[4]).toMatchObject({
      kind: 'qr',
      value: 'https://example.com/verify/CERT-0042',
    });
    expect(children[5]).toMatchObject({ kind: 'barcode', value: 'CERT-0042' });
  });
});

describe('right-to-left statement', () => {
  const result = compileCase('rtl-statement');
  it('carries direction on the page, sections and nodes', () => {
    expect(result.tree?.page).toMatchObject({ direction: 'rtl', locale: 'ar' });
    for (const node of result.tree?.body ?? []) {
      if (node.id !== 'urdu') expect(node.style.direction).toBe('rtl');
    }
    const urdu = result.tree?.body.find((node) => node.id === 'urdu');
    expect(urdu?.style).toMatchObject({ direction: 'rtl', fontFamily: 'Noto Naskh Arabic' });
  });
  it('keeps Arabic and Urdu text intact and marks bound runs', () => {
    const title = result.tree?.body[0];
    expect(title?.kind === 'text' ? title.runs : []).toEqual([
      { text: 'كشف الحساب: ', bound: false },
      { text: 'شركة النور', bound: true },
    ]);
    const table = tableOf(result, 'tbl');
    expect(table.rows.map((row) => row.cells[0]?.text)).toEqual(['خدمات استشارية', 'صيانة']);
    const mixed = result.tree?.body.at(-1);
    expect(mixed?.kind === 'text' ? mixed.runs.map((run) => run.bound) : []).toEqual([
      false,
      true,
      false,
      true,
    ]);
  });
});
