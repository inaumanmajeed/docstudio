import { describe, expect, it } from 'vitest';
import { render } from './render.js';
import type { RenderTarget } from './types.js';

const PAGE = {
  width: 210,
  height: 297,
  orientation: 'portrait',
  margins: [15, 15, 15, 15],
  direction: 'ltr',
  mode: 'flow',
  locale: 'en',
};

function fieldList(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    kind: 'fieldList',
    id: 'fl',
    style: {},
    items: [
      {
        id: 'name',
        label: [{ text: 'Patient', bound: false }],
        value: { text: 'Ada Lovelace', bound: true },
        span: 1,
      },
      {
        id: 'dob',
        label: [{ text: 'DOB', bound: false }],
        value: { text: '1815-12-10', bound: true },
        span: 2,
      },
    ],
    columns: 2,
    gap: 5,
    layout: 'stacked',
    ...extra,
  };
}

function htmlOf(
  body: unknown[],
  page: Record<string, unknown> = {},
  target: RenderTarget = 'screen',
) {
  const parsed: unknown = JSON.parse(
    JSON.stringify({ rdtVersion: '1', page: { ...PAGE, ...page }, body }),
  );
  return render(parsed, { target });
}

describe('field lists', () => {
  it('renders a grid with the declared columns and gap', () => {
    const result = htmlOf([fieldList()]);
    expect(result.diagnostics).toEqual([]);
    expect(result.html).toContain('display:grid');
    expect(result.html).toContain('grid-template-columns:repeat(2,1fr)');
    expect(result.html).toContain('gap:5mm');
  });

  it('spans a field across the columns it declares, clamped to the grid width', () => {
    const html = htmlOf([fieldList()]).html;
    expect(html).toContain('grid-column:span 1');
    expect(html).toContain('grid-column:span 2');
    const over = htmlOf([
      fieldList({ columns: 2, items: [{ id: 'a', label: [], value: { text: 'x' }, span: 9 }] }),
    ]).html;
    expect(over).toContain('grid-column:span 2');
    expect(over).not.toContain('grid-column:span 9');
  });

  it('escapes literal labels and isolates bound values', () => {
    const html = htmlOf([fieldList()]).html;
    expect(html).toMatch(/<div class="ds-fieldlist-label[^"]*">Patient<\/div>/);
    expect(html).toContain('<div class="ds-fieldlist-value"><bdi>Ada Lovelace</bdi></div>');
  });

  it('renders identically on screen, print and pdf targets', () => {
    const screen = htmlOf([fieldList()], {}, 'screen').html;
    const print = htmlOf([fieldList()], {}, 'print').html;
    const pdf = htmlOf([fieldList()], {}, 'pdf').html;
    const fieldlistOf = (html: string): string | undefined =>
      html.match(/<div class="ds-fieldlist[^>]*>.*?<\/div><\/div><\/div>/s)?.[0];
    expect(fieldlistOf(screen)).toBe(fieldlistOf(print));
    expect(fieldlistOf(screen)).toBe(fieldlistOf(pdf));
  });

  it('puts the label and value side by side in the inline layout', () => {
    const html = htmlOf([fieldList({ layout: 'inline' })]).html;
    expect(html).toContain('display:flex');
    expect(html).toContain('align-items:baseline');
  });

  it('applies labelStyle and valueStyle to every item', () => {
    const html = htmlOf([
      fieldList({ labelStyle: { fontWeight: 600 }, valueStyle: { fontSize: 11 } }),
    ]).html;
    expect(html).toContain('font-weight:600');
    expect(html).toContain('font-size:11pt');
  });

  it('mirrors field order in a right to left document', () => {
    const html = htmlOf([fieldList({ layout: 'inline' })], { direction: 'rtl' }).html;
    const labelIndex = html.indexOf('ds-fieldlist-label');
    const valueIndex = html.indexOf('ds-fieldlist-value');
    expect(labelIndex).toBeLessThan(valueIndex);
    expect(html).toContain('dir="rtl"');
  });

  it('skips a field list with no items and reports a diagnostic', () => {
    const result = htmlOf([fieldList({ items: [] })]);
    expect(result.html).not.toContain('ds-fieldlist');
    expect(result.diagnostics.some((d) => d.code === 'INVALID_RDT')).toBe(true);
  });
});
